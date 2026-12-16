/**
 * Operations only `RgbLibWeb` has: rgb-lib-wasm 1.0.0-beta.8 features that
 * React Native and WDK do not expose, so the platform-neutral facade
 * (`UTEXOWallet`, core's `SharedWalletApi`) has no method for them. They use
 * the same two parts as `operations.ts`: a pure `prepare` before admission,
 * and an `execute` that runs as one queued task.
 *
 * The runtime methods they call are optional in `RgbLibWasmWallet`: a custom
 * runtime without one rejects with `UNSUPPORTED_CAPABILITY`.
 *
 * Called by: `backend.ts`. Depends on: `runtime/codec.ts`, `consignment.ts`
 * (byte inputs), `errors.ts`.
 */
import { ValidationError } from '@utexo/rgb-sdk-core';
import type { RefreshTransfersResult } from '@utexo/rgb-sdk-core';
import * as codec from './runtime/codec.js';
import { consignmentBytes } from './consignment.js';
import { integer } from './config.js';
import { unsupported } from './errors.js';
import {
  issuanceAmounts,
  minConfirmations,
  signedPsbtOf,
  wireFeeRate,
  wireU64,
} from './operations.js';
import { summarizePsbt } from './runtime/psbt.js';
import type { WasmSession } from './runtime/session.js';
import type { RgbLibWasmWallet } from './runtime/types.js';

type Method<K extends keyof RgbLibWasmWallet> = NonNullable<
  RgbLibWasmWallet[K]
>;

/** The runtime's `Wallet.<name>`, bound; UNSUPPORTED_CAPABILITY when absent. */
export function walletMethod<K extends keyof RgbLibWasmWallet>(
  s: WasmSession,
  name: K,
  operation: string
): Method<K> {
  const fn = s.wallet[name];
  if (typeof fn !== 'function')
    throw unsupported(
      operation,
      `this runtime has no Wallet.${String(name)}()`
    );
  return (fn as (...args: unknown[]) => unknown).bind(s.wallet) as Method<K>;
}

function nonEmpty(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0)
    throw new ValidationError(`${field} must be a non-empty string`, field);
  return value;
}

/** Owned copies of a list of byte arrays (media, attachments). */
export function byteList(value: unknown, field: string): Uint8Array[] {
  if (value === undefined) return [];
  if (!Array.isArray(value))
    throw new ValidationError(`${field} must be an array of bytes`, field);
  return value.map((item) => {
    if (!(item instanceof Uint8Array) || item.length === 0)
      throw new ValidationError(
        `${field} must hold non-empty Uint8Arrays`,
        field
      );
    return new Uint8Array(item);
  });
}

// ── out of band (rgb-lib-wasm #285–#290) ────────────────────────────────────

/**
 * Sender side: the receiver's ACK of an out-of-band send, given out of band.
 * Resolves with the operation once every recipient of the batch has acked and
 * the TX is broadcast, else `undefined`.
 */
export const provideOutOfBandAck = {
  prepare: (recipientId: unknown) => nonEmpty(recipientId, 'recipientId'),
  async execute(
    s: WasmSession,
    recipientId: string
  ): Promise<{ txid: string; batchTransferIdx: number } | undefined> {
    const ack = walletMethod(s, 'provideOutOfBandAck', 'provideOutOfBandAck');
    const result = await ack(s.connected(), recipientId);
    return result === null || result === undefined
      ? undefined
      : codec.publicOperation(codec.decodeOperation(result));
  },
};

/** Options of `provideOutOfBandConsignment`. */
export interface RgbLibWebOutOfBandConsignmentOptions {
  /**
   * The media an asset unknown to this wallet needs, as bytes; each matches
   * an attachment of the consignment by its SHA-256 digest.
   */
  media?: Uint8Array[];
}

/**
 * Receiver side: the consignment of an out-of-band send, as bytes or base64.
 * Validates and accepts it as `refresh` does, with the same result.
 */
export const provideOutOfBandConsignment = {
  prepare(
    consignment: unknown,
    options: RgbLibWebOutOfBandConsignmentOptions | undefined
  ) {
    if (
      options !== undefined &&
      (options === null || typeof options !== 'object')
    )
      throw new ValidationError('options must be an object', 'options');
    return {
      bytes: consignmentBytes(consignment, 'provideOutOfBandConsignment'),
      media: byteList(options?.media, 'media'),
    };
  },
  async execute(
    s: WasmSession,
    v: { bytes: Uint8Array; media: Uint8Array[] }
  ): Promise<RefreshTransfersResult> {
    const provide = walletMethod(
      s,
      'provideOutOfBandConsignment',
      'provideOutOfBandConsignment'
    );
    return codec.publicRefresh(
      codec.decodeRefresh(
        await provide(s.connected(), v.bytes, v.media, s.signal)
      )
    );
  },
};

// ── issuance of UDA, CFA and BFA ────────────────────────────────────────────

function optionalText(value: unknown, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string')
    throw new ValidationError(`${field} must be a string`, field);
  return value;
}

function optionalBytes(value: unknown, field: string): Uint8Array | null {
  if (value === undefined || value === null) return null;
  if (!(value instanceof Uint8Array) || value.length === 0)
    throw new ValidationError(`${field} must be a non-empty Uint8Array`, field);
  return new Uint8Array(value);
}

function precision(value: unknown): number {
  return integer(value as number, 'precision', 0, 18);
}

/** `issueAssetUda`: a Unique Digital Asset, one token. */
export interface RgbLibWebIssueAssetUdaParams {
  ticker: string;
  name: string;
  details?: string | null;
  precision: number;
  /** The token's media, as bytes. */
  media?: Uint8Array | null;
  /** Up to 20 more media of the token, as bytes. */
  attachments?: Uint8Array[];
}

export const issueAssetUda = {
  prepare(p: RgbLibWebIssueAssetUdaParams) {
    const attachments = byteList(p.attachments, 'attachments');
    if (attachments.length > 20)
      throw new ValidationError(
        'attachments takes at most 20 media',
        'attachments'
      );
    return {
      ticker: nonEmpty(p.ticker, 'ticker'),
      name: nonEmpty(p.name, 'name'),
      details: optionalText(p.details, 'details'),
      precision: precision(p.precision),
      media: optionalBytes(p.media, 'media'),
      attachments,
    };
  },
  async execute(s: WasmSession, v: ReturnType<typeof this.prepare>) {
    const issue = walletMethod(s, 'issueAssetUda', 'issueAssetUda');
    const asset = await s.persisted(
      codec.decodeUda(
        issue(v.ticker, v.name, v.details, v.precision, v.media, v.attachments)
      )
    );
    return codec.publicUda(asset);
  },
};

/** `issueAssetCfa`: a Collectible Fungible Asset (no ticker). */
export interface RgbLibWebIssueAssetCfaParams {
  name: string;
  details?: string | null;
  precision: number;
  amounts: (number | bigint | string)[];
  /** The asset's media, as bytes. */
  media?: Uint8Array | null;
}

export const issueAssetCfa = {
  prepare(p: RgbLibWebIssueAssetCfaParams) {
    if (!Array.isArray(p.amounts) || p.amounts.length === 0)
      throw new ValidationError('amounts must be a non-empty array', 'amounts');
    return {
      name: nonEmpty(p.name, 'name'),
      details: optionalText(p.details, 'details'),
      precision: precision(p.precision),
      amounts: issuanceAmounts(p.amounts).amounts.map((n) => BigInt(n)),
      media: optionalBytes(p.media, 'media'),
    };
  },
  async execute(s: WasmSession, v: ReturnType<typeof this.prepare>) {
    const issue = walletMethod(s, 'issueAssetCfa', 'issueAssetCfa');
    const asset = await s.persisted(
      codec.decodeCfa(issue(v.name, v.details, v.precision, v.amounts, v.media))
    );
    return codec.publicCfa(asset);
  },
};

/**
 * `issueAssetBfa`: a Bridged Fungible Asset, issued with mint rights and no
 * units; its supply is minted against the bridge contract on an EVM chain.
 */
export interface RgbLibWebIssueAssetBfaParams {
  ticker: string;
  name: string;
  precision: number;
  /** How many mint rights to issue, 1 to 255. */
  mintRights: number;
  /** The EVM chain ID, as a u64. */
  chainId: number | bigint | string;
  /** The bridge contract on that chain. */
  contractAddress: string;
  /** An optional reject list contract on the same chain. */
  rejectListAddress?: string | null;
  /** Issue the link right. Default false. */
  linkRight?: boolean;
  /** The contract this asset is linked from. */
  linkedFromContract?: string | null;
  /** Skip the checks on `linkedFromContract`. Default false. */
  skipContractChecks?: boolean;
}

function optionalFlag(value: unknown, field: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== 'boolean')
    throw new ValidationError(`${field} must be a boolean`, field);
  return value;
}

export const issueAssetBfa = {
  prepare(p: RgbLibWebIssueAssetBfaParams) {
    return {
      ticker: nonEmpty(p.ticker, 'ticker'),
      name: nonEmpty(p.name, 'name'),
      precision: precision(p.precision),
      mintRights: integer(p.mintRights, 'mintRights', 1, 255),
      chainId: wireU64(p.chainId, 'chainId', true),
      contractAddress: nonEmpty(p.contractAddress, 'contractAddress'),
      rejectListAddress: optionalText(p.rejectListAddress, 'rejectListAddress'),
      linkRight: optionalFlag(p.linkRight, 'linkRight'),
      linkedFromContract: optionalText(
        p.linkedFromContract,
        'linkedFromContract'
      ),
      skipContractChecks: optionalFlag(
        p.skipContractChecks,
        'skipContractChecks'
      ),
    };
  },
  async execute(s: WasmSession, v: ReturnType<typeof this.prepare>) {
    const issue = walletMethod(s, 'issueAssetBfa', 'issueAssetBfa');
    const asset = await s.persisted(
      codec.decodeBfa(
        issue(
          v.ticker,
          v.name,
          v.precision,
          v.mintRights,
          v.chainId,
          v.contractAddress,
          v.rejectListAddress,
          v.linkRight,
          v.linkedFromContract,
          v.skipContractChecks
        )
      )
    );
    return codec.publicBfa(asset);
  },
};

// ── contracts ───────────────────────────────────────────────────────────────

/**
 * `exportContract`: an asset's contract (no bundles) and its media, as bytes,
 * for `importContract` on another wallet.
 */
export const exportContract = {
  prepare: (assetId: unknown) => nonEmpty(assetId, 'assetId'),
  async execute(
    s: WasmSession,
    assetId: string
  ): Promise<codec.ExportedContract> {
    const fn = walletMethod(s, 'exportContract', 'exportContract');
    const { contract, media } = codec.decodeExportedContract(fn(assetId));
    // Owned copies: the runtime may reuse its buffers.
    return {
      contract: new Uint8Array(contract),
      media: media.map((m) => new Uint8Array(m)),
    };
  },
};

/** Options of `importContract`. */
export interface RgbLibWebImportContractOptions {
  /** The contract's media, as `exportContract` gives them. */
  media?: Uint8Array[];
}

/**
 * `importContract`: makes an asset known to this wallet from its contract,
 * as bytes or base64, so it can be received without a consignment first.
 */
export const importContract = {
  prepare(
    contract: unknown,
    options: RgbLibWebImportContractOptions | undefined
  ) {
    if (
      options !== undefined &&
      (options === null || typeof options !== 'object')
    )
      throw new ValidationError('options must be an object', 'options');
    return {
      contract: consignmentBytes(contract, 'importContract'),
      media: byteList(options?.media, 'media'),
    };
  },
  async execute(
    s: WasmSession,
    v: { contract: Uint8Array; media: Uint8Array[] }
  ): Promise<void> {
    const fn = walletMethod(s, 'importContract', 'importContract');
    fn(v.contract, v.media);
    await s.persisted(undefined);
  },
};

// ── PSBT and descriptors ────────────────────────────────────────────────────

/** `inspectPsbt`: what a PSBT spends and pays, without signing or changing it. */
export const inspectPsbt = {
  prepare: (psbt: unknown) => nonEmpty(psbt, 'psbt'),
  async execute(s: WasmSession, psbt: string): Promise<codec.PsbtInspection> {
    const fn = walletMethod(s, 'inspectPsbt', 'inspectPsbt');
    return codec.decodePsbtInspection(fn(psbt));
  },
};

/**
 * `getDescriptors`: the colored and vanilla output descriptors. A wallet
 * opened from a mnemonic gives descriptors that hold its account private
 * keys.
 */
export const getDescriptors = {
  async execute(s: WasmSession): Promise<codec.WalletDescriptors> {
    const fn = walletMethod(s, 'getDescriptors', 'getDescriptors');
    return codec.decodeDescriptors(fn());
  },
};

// ── drain and delete ────────────────────────────────────────────────────────

/**
 * `drainWalletTo`: rgb-lib's `drainTo`. Sends every UTXO of the wallet,
 * colored ones included, to `address`, which **destroys the wallet's RGB
 * assets**. `destroyAssets: true` is required to say so. Not core's
 * `drainTo` (vanilla balance only), which the facade would call by that name.
 */
export interface RgbLibWebDrainParams {
  address: string;
  /** sat/vB. Default: the SDK's fee rate. */
  feeRate?: number;
  /** Must be `true`: the colored UTXOs are spent and their assets destroyed. */
  destroyAssets: true;
}

export const drainWallet = {
  prepare(p: RgbLibWebDrainParams) {
    if (p.destroyAssets !== true)
      throw new ValidationError(
        'drainWalletTo spends the colored UTXOs too and destroys their RGB assets; pass destroyAssets: true',
        'destroyAssets'
      );
    return {
      address: nonEmpty(p.address, 'address'),
      feeRate: wireFeeRate(p.feeRate),
    };
  },
  async begin(
    s: WasmSession,
    v: ReturnType<typeof this.prepare>,
    dryRun: boolean,
    operation: string
  ): Promise<string> {
    const fn = walletMethod(s, 'drainToBegin', operation);
    return codec.str(
      await fn(s.connected(), v.address, v.feeRate, dryRun, s.signal),
      'PSBT'
    );
  },
  async execute(s: WasmSession, v: ReturnType<typeof this.prepare>) {
    const psbt = await this.begin(s, v, true, 'drainWalletTo');
    const end = walletMethod(s, 'drainToEnd', 'drainWalletTo');
    return { txid: codec.str(await end(s.connected(), s.sign(psbt)), 'txid') };
  },
};

/** What `drainWalletBegin` shows before approval. */
export interface RgbLibWebDrainBeginResult {
  /** The unsigned PSBT (base64) to show and sign. */
  psbt: string;
  txid: string;
}

export const drainWalletBegin = {
  prepare: drainWallet.prepare,
  async execute(
    s: WasmSession,
    v: ReturnType<typeof drainWallet.prepare>
  ): Promise<RgbLibWebDrainBeginResult> {
    const psbt = await drainWallet.begin(s, v, false, 'drainWalletBegin');
    return { psbt, txid: summarizePsbt(psbt).txid };
  },
};

export const drainWalletEnd = {
  prepare: (p: { signedPsbt: string }) => signedPsbtOf(p),
  async execute(s: WasmSession, signedPsbt: string) {
    const end = walletMethod(s, 'drainToEnd', 'drainWalletEnd');
    return {
      txid: codec.str(await end(s.connected(), signedPsbt), 'txid'),
    };
  },
};

/**
 * `deleteFailedTransfers`: rgb-lib's `deleteTransfers`. Deletes failed
 * transfers: one batch, or every failed one. Resolves `true` when any was
 * deleted.
 */
export interface RgbLibWebDeleteTransfersParams {
  batchTransferIdx?: number;
  /** Without `batchTransferIdx`: only the transfers with no asset. */
  noAssetOnly?: boolean;
}

export const deleteFailedTransfers = {
  prepare(p: RgbLibWebDeleteTransfersParams) {
    const idx =
      p.batchTransferIdx === undefined
        ? null
        : integer(p.batchTransferIdx, 'batchTransferIdx', 0, 0x7fff_ffff);
    return { idx, noAssetOnly: optionalFlag(p.noAssetOnly, 'noAssetOnly') };
  },
  async execute(
    s: WasmSession,
    v: ReturnType<typeof this.prepare>
  ): Promise<boolean> {
    const fn = walletMethod(s, 'deleteTransfers', 'deleteFailedTransfers');
    const deleted = codec.bool(fn(v.idx, v.noAssetOnly), 'deleted');
    await s.persisted(undefined);
    return deleted;
  },
};

// ── link (IFA and BFA) ──────────────────────────────────────────────────────

/** `link`: links an IFA or BFA asset that has the link right to another contract. */
export interface RgbLibWebLinkParams {
  assetId: string;
  /** The contract the asset is linked to. */
  linkedToContract: string;
  /** sat/vB. Default: the SDK's fee rate. */
  feeRate?: number;
  /** Default 1. */
  minConfirmations?: number;
  /** Skip the checks on `linkedToContract`. Default false. */
  skipContractChecks?: boolean;
}

/** What `linkBegin` shows before approval, and what recovery needs. */
export interface RgbLibWebLinkBeginResult {
  /** The unsigned PSBT (base64) to show and sign. */
  psbt: string;
  txid: string;
  /** For `failTransfers` if the link is not approved. */
  batchTransferIdx: number;
}

export const link = {
  prepare(p: RgbLibWebLinkParams) {
    return {
      assetId: nonEmpty(p.assetId, 'assetId'),
      linkedToContract: nonEmpty(p.linkedToContract, 'linkedToContract'),
      feeRate: wireFeeRate(p.feeRate),
      minConfirmations: minConfirmations(p.minConfirmations, 1, 1),
      skipContractChecks: optionalFlag(
        p.skipContractChecks,
        'skipContractChecks'
      ),
    };
  },
  async begin(
    s: WasmSession,
    v: ReturnType<typeof this.prepare>,
    dryRun: boolean,
    operation: string
  ): Promise<{ psbt: string; batchTransferIdx: number }> {
    const fn = walletMethod(s, 'linkBegin', operation);
    const begun = codec.record(
      await fn(
        s.connected(),
        v.assetId,
        v.linkedToContract,
        v.feeRate,
        v.minConfirmations,
        v.skipContractChecks,
        dryRun,
        s.signal
      ),
      'link begin result'
    );
    return {
      psbt: codec.str(begun.psbt, 'PSBT'),
      batchTransferIdx: codec.int(
        begun.batchTransferIdx,
        'batch transfer idx',
        'i32'
      ),
    };
  },
  async execute(s: WasmSession, v: ReturnType<typeof this.prepare>) {
    const { psbt } = await this.begin(s, v, true, 'link');
    const end = walletMethod(s, 'linkEnd', 'link');
    return codec.publicOperation(
      codec.decodeOperation(await end(s.connected(), s.sign(psbt)))
    );
  },
};

export const linkBegin = {
  prepare: link.prepare,
  async execute(
    s: WasmSession,
    v: ReturnType<typeof link.prepare>
  ): Promise<RgbLibWebLinkBeginResult> {
    const begun = await link.begin(s, v, false, 'linkBegin');
    return { ...begun, txid: summarizePsbt(begun.psbt).txid };
  },
};

export const linkEnd = {
  prepare: (p: { signedPsbt: string }) => signedPsbtOf(p),
  async execute(s: WasmSession, signedPsbt: string) {
    const end = walletMethod(s, 'linkEnd', 'linkEnd');
    return codec.publicOperation(
      codec.decodeOperation(await end(s.connected(), signedPsbt))
    );
  },
};
