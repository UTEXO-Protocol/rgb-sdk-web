/**
 * The public operations (ADR-0002 step 4), each in two parts:
 *
 * - `prepare`: pure. Validates the owned params, applies the input rules and
 *   builds the WASM arguments in the wire form beta.9 takes (BigInt for u64
 *   amounts, fee rates and `WitnessData`). It runs before
 *   admission: no network, no WASM call, no queue.
 * - `execute`: one queued task. Calls the WASM wallet through the session,
 *   applies the rules that need runtime values (the invoice in `send`),
 *   decodes the result with the codec and projects it to the core type.
 *
 * Neither part enqueues work or connects: the backend does that, before the
 * task enters the queue. A synchronous WASM mutation is reported only after
 * `session.persisted()` has flushed it.
 *
 * Also here: the input rules shared by the operations (`skipSync`, receive
 * assignments, asset schema filter, amounts, wire helpers).
 *
 * Called by: `backend.ts`. Depends on: `runtime/session.ts` (the wallet),
 * `runtime/codec.ts` (results), `config.ts` (`integer()`), `errors.ts`.
 */
import {
  InvalidAmountError,
  U64_MAX,
  ValidationError,
  normalizeAmount,
  normalizeIssuanceAmounts,
  validateBurnParams,
  validateReceiveExpiration,
  validateSendExpiration,
  validateTransportEndpoints,
  validateConsignmentLookup,
  seedFromMnemonic,
} from '@utexo/rgb-sdk-core';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import type {
  AmountInput,
  BurnParams,
  OperationEndResult,
  CreateUtxosBeginRequestModel,
  CreateUtxosEndRequestModel,
  EstimateFeeResult,
  FailTransfersRequest,
  IndexerUrlInfo,
  InflateAssetIfaRequestModel,
  InflateEndRequestModel,
  IssueAssetIfaRequestModel,
  IssueAssetNiaRequestModel,
  ListAssetsOptions,
  OnchainSendBatchRequestModel,
  OnchainSendBeginResult,
  OnchainSendRequestModel,
  ReceiveAssignmentKind,
  ReceiveParams,
  RefreshFilterStatus,
  RefreshOptions,
  SendAssetEndRequestModel,
  SendBtcBeginRequestModel,
  SendBtcEndRequestModel,
} from '@utexo/rgb-sdk-core';
import * as codec from './runtime/codec.js';
import { integer } from './config.js';
import type { VssSetting } from './config.js';
import {
  RgbLibWebError,
  asCause,
  isCannotEndTransfer,
  messageOf,
  rgbLibWasmErrorCode,
  unsupported,
} from './errors.js';
import { summarizePsbt } from './runtime/psbt.js';
import { vssTargetId } from './vss-state.js';
import type { WasmSession } from './runtime/session.js';

/** What `execute` needs from the backend's connection. */
export interface OnlineContext {
  proxyEndpoint: string;
}

/**
 * Types `execute`'s prepared value from `prepare`'s result, so neither has to
 * name the other.
 */
function operation<A extends unknown[], V, X extends unknown[], R>(op: {
  prepare: (...args: A) => V;
  execute: (s: WasmSession, v: V, ...rest: X) => R;
}) {
  return op;
}

// The one-step operations (`createUtxos`, `sendBtc`, `onchainSend`,
// `onchainSendBatch`, `inflate`, `burn`, and `drainTo` and `link` in
// `engine-only.ts`) call rgb-lib-wasm's own one-step method: a real begin,
// signing with the wallet keys and the end in one call, which restores the
// wallet on any failure, so a failed signing or end leaves nothing reserved.
// Since beta.9 a dry-run begin saves and reserves nothing and its end rejects
// with `UnknownTransfer`, so no begin here passes `dryRun: true` before an end.
// The separate begins (`beginEnd`) pass false: their inputs stay reserved
// while the user decides.

function fail(message: string): never {
  throw new RgbLibWebError('INVALID_PARAMS', message);
}

// ── input amounts ───────────────────────────────────────────────────────────
// Core's `normalizeAmount` / `normalizeIssuanceAmounts` (contract v2): a safe
// integer `number`, a `bigint` or a decimal string, up to u64::MAX, as the
// BigInt the runtime takes. Anything else is INVALID_AMOUNT. No u64 is ever
// rounded. Output amounts are decoded in `runtime/codec.ts`.

/** An amount that must not be zero: INVALID_AMOUNT, as a bad value is. */
function nonZero(value: bigint, field: string): bigint {
  if (value === 0n)
    throw new InvalidAmountError(`${field} must be at least 1`, field);
  return value;
}

/** A u64 input (an RGB amount or sats), checked, as the BigInt the runtime takes. */
export function wireU64(
  value: AmountInput,
  field: string,
  positive = false
): bigint {
  const n = normalizeAmount(value, field);
  return positive ? nonZero(n, field) : n;
}

/** Issuance or inflation amounts: each at least 1, their total at most u64::MAX. */
function allocationAmounts(amounts: readonly AmountInput[], field: string) {
  return normalizeIssuanceAmounts(amounts, field).map((n, i) =>
    nonZero(n, `${field}[${i}]`)
  );
}

/**
 * Issuance allocations and inflation rights, checked before any WASM call:
 * each at least 1, and the max supply (issued plus inflatable) at most
 * u64::MAX, which bounds every balance of the asset too.
 */
export function issuanceAmounts(
  amounts: readonly AmountInput[],
  inflationAmounts: readonly AmountInput[] = []
): { amounts: bigint[]; inflationAmounts: bigint[] } {
  const exact = allocationAmounts(amounts, 'amounts');
  const inflation = allocationAmounts(inflationAmounts, 'inflationAmounts');
  const total = [...exact, ...inflation].reduce((sum, n) => sum + n, 0n);
  if (total > U64_MAX)
    throw new InvalidAmountError(
      `The total of amounts and inflationAmounts (${total}) is above u64::MAX (${U64_MAX})`,
      'inflationAmounts'
    );
  return { amounts: exact, inflationAmounts: inflation };
}

/** A positive integer sat/vB, as a decimal string. */
function feeRate(value: number = 2): string {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RgbLibWebError(
      'FEE_RATE_UNSUPPORTED',
      'RGB Lib requires a positive integer feeRate in sat/vB'
    );
  }
  return String(value);
}

// ── shared input rules ──────────────────────────────────────────────────────

/** Omitted or null is `false`; anything but a boolean is INVALID_PARAMS. */
export function skipSyncOf(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value !== 'boolean')
    throw new ValidationError('skipSync must be a boolean', 'skipSync');
  return value;
}

/** Reads that sync first need a connection; `skipSync: true` reads work offline. */
export const syncs = (options: { skipSync?: boolean } | null | undefined) =>
  !skipSyncOf(options?.skipSync);

const RECEIVE_KINDS: Record<ReceiveAssignmentKind, 'amount' | 'none'> = {
  Fungible: 'amount',
  InflationRight: 'amount',
  NonFungible: 'none',
  MintRight: 'none',
  Any: 'none',
};

/** The invoice assignment for a receive; the same rules as React Native. */
function resolveReceiveAssignment(
  kind: ReceiveAssignmentKind | undefined,
  amount: AmountInput | undefined
): ReceiveAssignmentKind {
  const resolved = kind ?? (amount === undefined ? 'Any' : 'Fungible');
  // Own keys only: "constructor" or "toString" are not kinds.
  const rule = Object.hasOwn(RECEIVE_KINDS, resolved)
    ? RECEIVE_KINDS[resolved]
    : undefined;
  if (rule === undefined)
    throw new ValidationError(
      `Unknown assignmentKind: ${String(kind)}`,
      'assignmentKind'
    );
  if (rule === 'amount' && amount === undefined)
    throw new ValidationError(`${resolved} receive requires amount`, 'amount');
  if (rule === 'none' && amount !== undefined)
    throw new ValidationError(`${resolved} receive takes no amount`, 'amount');
  return resolved;
}

/** Every schema of rgb-lib-wasm beta.9. */
const WASM_SCHEMAS = ['Nia', 'Uda', 'Cfa', 'Ifa', 'Bfa'];
function validateAssetSchemas(schemas: unknown): string[] {
  if (schemas === undefined) return [];
  if (!Array.isArray(schemas))
    throw new ValidationError(
      'filterAssetSchemas must be an array',
      'filterAssetSchemas'
    );
  for (const schema of schemas) {
    if (!WASM_SCHEMAS.includes(schema))
      throw new ValidationError(
        `Unknown asset schema: ${String(schema)}`,
        'filterAssetSchemas'
      );
  }
  return [...schemas];
}

export function wireFeeRate(value: number | undefined): bigint {
  return BigInt(feeRate(value));
}
export function minConfirmations(
  value: number | undefined,
  fallback: number,
  min: number
) {
  return integer(value ?? fallback, 'minConfirmations', min, 255);
}

// ── bitcoin ─────────────────────────────────────────────────────────────────

export const getAddress = {
  /** A new address is a synchronous mutation: flushed before it is returned. */
  execute: (s: WasmSession) =>
    s.persisted(codec.str(s.wallet.getAddress(), 'address')),
};

/** The runtime syncs first unless `skipSync`, as on React Native. */
export const getBtcBalance = {
  async execute(s: WasmSession, skipSync: boolean) {
    return codec.publicBtcBalance(
      codec.decodeBtcBalance(
        await s.wallet.getBtcBalance(s.readHandle(skipSync), skipSync)
      )
    );
  },
};

export const listUnspents = {
  async execute(s: WasmSession, skipSync: boolean) {
    return codec
      .decodeUnspents(
        await s.wallet.listUnspents(s.readHandle(skipSync), false, skipSync)
      )
      .map(codec.publicUnspent);
  },
};

type CreateUtxosParams = {
  upTo?: boolean;
  num?: number;
  size?: number;
  feeRate?: number;
  skipSync?: boolean;
};

export const createUtxos = operation({
  prepare: (p: CreateUtxosParams) => ({
    upTo: p.upTo ?? true,
    num: p.num === undefined ? null : integer(p.num, 'num', 1, 255),
    size: p.size === undefined ? null : integer(p.size, 'size', 1, 0xffffffff),
    feeRate: wireFeeRate(p.feeRate),
    skipSync: skipSyncOf(p.skipSync),
  }),
  /**
   * rgb-lib-wasm's `createUtxos`: begin, sign with the wallet keys, end. The
   * signal can stop the begin; once the PSBT is signed the end runs to its
   * result.
   */
  async execute(s: WasmSession, v) {
    return codec.int(
      await s.wallet.createUtxos(
        s.connected(),
        v.upTo,
        // Not exact: up to `num` UTXOs as funds allow.
        false,
        v.num,
        v.size,
        v.feeRate,
        v.skipSync,
        s.signal
      ),
      'created UTXOs',
      'u8'
    );
  },
});

function beginCreateUtxos(
  s: WasmSession,
  v: ReturnType<typeof createUtxos.prepare>
): Promise<string> {
  return s.wallet.createUtxosBegin(
    s.connected(),
    v.upTo,
    // Not exact: up to `num` UTXOs as funds allow.
    false,
    v.num,
    v.size,
    v.feeRate,
    v.skipSync,
    false,
    s.signal
  );
}

export const sendBtc = operation({
  prepare: (p: SendBtcBeginRequestModel) => ({
    address: p.address,
    amount: wireU64(p.amount, 'amount', true),
    feeRate: wireFeeRate(p.feeRate),
    skipSync: skipSyncOf(p.skipSync),
  }),
  /** rgb-lib-wasm's `sendBtc`: begin, sign, end, as `createUtxos`. */
  async execute(s: WasmSession, v) {
    return codec.str(
      await s.wallet.sendBtc(
        s.connected(),
        v.address,
        v.amount,
        v.feeRate,
        v.skipSync,
        s.signal
      ),
      'txid'
    );
  },
});

function beginSendBtc(
  s: WasmSession,
  v: ReturnType<typeof sendBtc.prepare>
): Promise<string> {
  return s.wallet.sendBtcBegin(
    s.connected(),
    v.address,
    v.amount,
    v.feeRate,
    v.skipSync,
    false,
    s.signal
  );
}

export const estimateFeeRate = {
  prepare: (blocks: number) => integer(blocks, 'blocks', 1, 0xffff),
  async execute(s: WasmSession, blocks: number) {
    return codec.publicFeeEstimate(
      codec.decodeFeeEstimate(
        await s.wallet.getFeeEstimation(s.connected(), blocks)
      )
    );
  },
};

// ── rgb assets ──────────────────────────────────────────────────────────────

export const listAssets = {
  execute(s: WasmSession, options: ListAssetsOptions | undefined) {
    // Validated in the queue, as on React Native; nothing has run yet.
    const schemas = validateAssetSchemas(options?.filterAssetSchemas);
    return codec.publicAssets(codec.decodeAssets(s.wallet.listAssets(schemas)));
  },
};

/** `AssetMetadataApi.getAssetMetadata`; an unknown asset is ASSET_NOT_FOUND. */
export const getAssetMetadata = {
  prepare(assetId: unknown): string {
    if (typeof assetId !== 'string' || assetId.length === 0)
      throw new ValidationError(
        'assetId must be a non-empty string',
        'assetId'
      );
    return assetId;
  },
  execute: (s: WasmSession, assetId: string) =>
    codec.decodeAssetMetadata(s.wallet.getAssetMetadata(assetId)),
};

export const getAssetBalance = {
  execute: (s: WasmSession, assetId: string) =>
    codec.publicBalance(codec.decodeBalance(s.wallet.getAssetBalance(assetId))),
};

export const issueAssetNia = operation({
  prepare: (p: IssueAssetNiaRequestModel) => ({
    ticker: p.ticker,
    name: p.name,
    amounts: issuanceAmounts(p.amounts).amounts,
    precision: integer(p.precision, 'precision', 0, 18),
  }),
  async execute(s: WasmSession, v) {
    const asset = await s.persisted(
      codec.decodeNia(
        s.wallet.issueAssetNia(v.ticker, v.name, v.precision, v.amounts)
      )
    );
    return codec.publicNia(asset);
  },
});

/** An optional boolean flag: omitted is `false`. */
function flag(value: unknown, field: string): boolean {
  if (value === undefined) return false;
  if (typeof value !== 'boolean')
    throw new ValidationError(`${field} must be a boolean`, field);
  return value;
}

/**
 * An IFA or BFA ticker (rgb-lib-wasm beta.9): omitted or null issues the
 * asset without one. rgb-lib checks a given one (1 to 16 Unicode
 * characters, any case; else `InvalidTicker`, INVALID_PARAMS).
 */
export function optionalTicker(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string')
    throw new ValidationError('ticker must be a string or null', 'ticker');
  return value;
}

export const issueAssetIfa = operation({
  prepare: (p: IssueAssetIfaRequestModel) => {
    const exact = issuanceAmounts(p.amounts, p.inflationAmounts);
    const from = p.linkedFromContract ?? null;
    if (from !== null && (typeof from !== 'string' || from.length === 0))
      throw new ValidationError(
        'linkedFromContract must be a non-empty string or null',
        'linkedFromContract'
      );
    return {
      ticker: optionalTicker(p.ticker),
      name: p.name,
      amounts: exact.amounts,
      inflationAmounts: exact.inflationAmounts,
      precision: integer(p.precision, 'precision', 0, 18),
      rejectListUrl: p.rejectListUrl ?? null,
      linkRight: flag(p.linkRight, 'linkRight'),
      linkedFromContract: from,
      skipContractChecks: flag(p.skipContractChecks, 'skipContractChecks'),
    };
  },
  async execute(s: WasmSession, v) {
    const asset = await s.persisted(
      codec.decodeIfa(
        s.wallet.issueAssetIfa(
          v.ticker,
          v.name,
          v.precision,
          v.amounts,
          v.inflationAmounts,
          v.rejectListUrl,
          v.linkRight,
          v.linkedFromContract,
          v.skipContractChecks
        )
      )
    );
    return codec.publicIfa(asset);
  },
});

export const inflate = operation({
  prepare: (p: InflateAssetIfaRequestModel) => ({
    assetId: p.assetId,
    amounts: allocationAmounts(p.inflationAmounts, 'inflationAmounts'),
    feeRate: wireFeeRate(p.feeRate),
    minConfirmations: minConfirmations(p.minConfirmations, 1, 1),
  }),
  /** rgb-lib-wasm's `inflate`: begin, sign, end, as `createUtxos`. */
  async execute(s: WasmSession, v) {
    return codec.publicOperation(
      codec.decodeOperation(
        await s.wallet.inflate(
          s.connected(),
          v.assetId,
          v.amounts,
          v.feeRate,
          v.minConfirmations,
          s.signal
        )
      )
    );
  },
});

/** `inflateBegin` returns an `InflateBeginResult`; the PSBT is what is signed. */
async function beginInflate(
  s: WasmSession,
  v: ReturnType<typeof inflate.prepare>
): Promise<string> {
  const begun = codec.record(
    await s.wallet.inflateBegin(
      s.connected(),
      v.assetId,
      v.amounts,
      v.feeRate,
      v.minConfirmations,
      false,
      s.signal
    ),
    'inflate begin result'
  );
  return codec.str(begun.psbt, 'PSBT');
}

/**
 * Burns `amount` of an asset (`burnBegin`, sign, `burnEnd`). The params
 * are checked by core's `validateBurnParams`, as on React Native;
 * `burnRecipient` is the runtime's `burnReason`, 32 bytes as hex.
 */
export const burn = operation({
  prepare: (p: BurnParams) => {
    validateBurnParams(p);
    return {
      assetId: p.assetId,
      amount: wireU64(p.amount, 'amount', true),
      burnReason: p.burnRecipient ?? null,
      feeRate: wireFeeRate(p.feeRate),
      minConfirmations: minConfirmations(p.minConfirmations, 1, 1),
    };
  },
  /** rgb-lib-wasm's `burn`: begin, sign, end, as `createUtxos`. */
  async execute(s: WasmSession, v) {
    return codec.publicOperation(
      codec.decodeOperation(
        await s.wallet.burn(
          s.connected(),
          v.assetId,
          v.amount,
          v.burnReason,
          v.feeRate,
          v.minConfirmations,
          s.signal
        )
      )
    );
  },
});

// ── receive and send ────────────────────────────────────────────────────────

/**
 * Receive options of rgb-lib-wasm beta.9 that core's `ReceiveParams` does
 * not have, so only `RgbLibWeb` takes them.
 */
export interface RgbLibWebReceiveOptions {
  /**
   * How many transfers the invoice takes (rgb-lib's `quota`), default 1. A
   * blind receive takes at most `maxAllocationsPerUtxo`.
   */
  quota?: number;
  /**
   * How rgb-lib checks the received amount: `Whatever` (default: any amount
   * is accepted), `Exact` or `AtLeast` the invoice amount. `Exact` and
   * `AtLeast` need an `amount`.
   */
  receiveAmountPolicy?: 'Whatever' | 'Exact' | 'AtLeast';
  /** The invoice's encryption preference; rgb-lib's default `Required`. */
  encryption?: 'Required' | 'Unsupported' | 'Optional';
  /**
   * Witness receive only: reuse the `address` of an earlier witness receive
   * on this wallet (its result's `address`). Reuse links the payments
   * on-chain.
   */
  address?: string;
  /**
   * Make an invoice with no transport endpoint: the sender pays it out of
   * band and hands over the consignment, which `provideOutOfBandConsignment`
   * takes; then give the sender the ACK so it can call
   * `provideOutOfBandAck(recipientId)`. Works offline. Not with a `quota`
   * above 1 or an `address`.
   */
  outOfBand?: boolean;
}

const RECEIVE_AMOUNT_POLICIES = ['Whatever', 'Exact', 'AtLeast'] as const;

/**
 * The invoice's transport endpoints (core `InvoiceRequest`); omitted is the
 * connected proxy. rgb-lib takes at most one (core
 * `validateTransportEndpoints`), and an empty list means out of band, which
 * is `outOfBand: true` here.
 */
function transportEndpointsOf(value: unknown): string[] | null {
  if (value === undefined) return null;
  validateTransportEndpoints(value);
  if (value.length === 0)
    throw new ValidationError(
      'transportEndpoints must not be empty; for an invoice without one pass outOfBand: true',
      'transportEndpoints'
    );
  return [...value];
}
const ENCRYPTIONS = ['Required', 'Unsupported', 'Optional'] as const;

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string
): T | null {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !allowed.includes(value as T))
    throw new ValidationError(
      `${field} must be one of ${allowed.join(', ')}`,
      field
    );
  return value as T;
}

export const receive = operation({
  prepare: (
    p: ReceiveParams & RgbLibWebReceiveOptions & { witness?: boolean },
    witness?: boolean
  ) => {
    // The same check order as before the split: the first error is the same.
    const useWitness = witness ?? p.witness ?? true;
    // Absolute expiry (core InvoiceRequest): wins over durationSeconds, which
    // is then not read. rgb-lib's bounds: now to ten years from now.
    const expiresAt = p.expirationTimestamp;
    if (expiresAt !== undefined) validateReceiveExpiration(expiresAt);
    const duration =
      expiresAt === undefined
        ? integer(p.durationSeconds ?? 86400, 'durationSeconds', 1, 0xffffffff)
        : 0;
    const endpoints = transportEndpointsOf(p.transportEndpoints);
    const kind = resolveReceiveAssignment(p.assignmentKind, p.amount);
    const amount =
      p.amount === undefined ? null : wireU64(p.amount, 'amount', true);
    const policy =
      oneOf(
        p.receiveAmountPolicy,
        RECEIVE_AMOUNT_POLICIES,
        'receiveAmountPolicy'
      ) ?? 'Whatever';
    if (policy !== 'Whatever' && amount === null)
      throw new ValidationError(
        `receiveAmountPolicy ${policy} needs an amount`,
        'receiveAmountPolicy'
      );
    if (
      p.quota !== undefined &&
      (!Number.isSafeInteger(p.quota) || p.quota < 1 || p.quota > 0xffffffff)
    )
      throw new ValidationError(
        'quota must be an integer between 1 and 4294967295',
        'quota'
      );
    const quota = p.quota ?? null;
    const address = p.address === undefined ? null : p.address;
    if (address !== null) {
      if (typeof address !== 'string' || address.length === 0)
        throw new ValidationError(
          'address must be a non-empty string',
          'address'
        );
      if (!useWitness)
        throw new ValidationError(
          'address is for a witness receive only',
          'address'
        );
    }
    if (p.outOfBand !== undefined && typeof p.outOfBand !== 'boolean')
      throw new ValidationError('outOfBand must be a boolean', 'outOfBand');
    const outOfBand = p.outOfBand ?? false;
    if (outOfBand && quota !== null && quota > 1)
      throw new ValidationError(
        'an out-of-band invoice takes one transfer: quota must be 1',
        'quota'
      );
    if (outOfBand && address !== null)
      throw new ValidationError(
        'address needs a transport endpoint: not with outOfBand',
        'address'
      );
    if (outOfBand && endpoints !== null)
      throw new ValidationError(
        'an out-of-band invoice has no transport endpoint: not with transportEndpoints',
        'transportEndpoints'
      );
    return {
      witness: useWitness,
      outOfBand,
      assetId: p.assetId ?? null,
      duration,
      expiresAt: expiresAt ?? null,
      endpoints,
      // An Assignment: { Fungible: n } and { InflationRight: n } carry the
      // amount; the other kinds are unit variants.
      assignment: amount === null ? kind : { [kind]: amount },
      minConfirmations: minConfirmations(p.minConfirmations, 0, 0),
      policy,
      encryption: oneOf(p.encryption, ENCRYPTIONS, 'encryption'),
      quota,
      address,
    };
  },
  async execute(s: WasmSession, v, online: OnlineContext | undefined) {
    // An absolute expiry as given; else it starts when the invoice is made.
    const expiry = BigInt(
      v.expiresAt ?? Math.floor(Date.now() / 1000) + v.duration
    );
    // Without options: `Whatever` (any received amount is accepted, as
    // before beta.8), rgb-lib's encryption default and one transfer, as on
    // React Native.
    // Out of band: no endpoint, and no connection needed.
    const args = [
      v.outOfBand ? s.readHandle(true) : s.connected(),
      v.assetId,
      v.assignment,
      v.policy,
      expiry,
      v.outOfBand ? [] : (v.endpoints ?? [online!.proxyEndpoint]),
      v.minConfirmations,
      v.encryption,
      v.quota,
    ] as const;
    return codec.publicReceive(
      codec.decodeReceive(
        await (v.witness
          ? s.wallet.witnessReceive(...args, v.address)
          : s.wallet.blindReceive(...args))
      )
    );
  },
});

export const decodeRGBInvoice = {
  prepare(params: { invoice: string }) {
    if (typeof params !== 'object' || params === null)
      throw new ValidationError(
        'decodeRGBInvoice needs a params object',
        'params'
      );
    const { invoice } = params;
    if (typeof invoice !== 'string' || invoice.length === 0)
      throw new ValidationError(
        'invoice must be a non-empty string',
        'invoice'
      );
    return invoice;
  },
  execute: (s: WasmSession, invoice: string) =>
    codec.publicInvoice(codec.decodeInvoice(s.invoiceData(invoice)), invoice),
};

/** rgb-lib's own default: invoices without `exp` get one hour. */
const DEFAULT_SEND_EXPIRY_SECONDS = 3600n;
/** Time left to detect the ACK and broadcast before the invoice expires. */
const SEND_EXPIRY_MARGIN_SECONDS = 600n;
/**
 * rgb-lib's shortest transfer expiry from now (core `validateSendExpiration`).
 * An invoice must expire after both: the derived expiry is the earliest
 * invoice expiry less the margin.
 */
const SEND_MIN_LEAD_SECONDS = 300n;

/**
 * Send options of rgb-lib-wasm beta.9 that core's `OnchainSendRequestModel`
 * does not have, so only `RgbLibWeb` takes them.
 */
export interface RgbLibWebSendOptions {
  /**
   * Pay an invoice that has no transport endpoint out of band. Without it
   * such an invoice is refused (`UNSUPPORTED_CAPABILITY`), also through the
   * facade. The send then waits (`WaitingCounterparty`) until the app hands
   * the consignment (`getConsignment(assetId, txid)`) to the receiver, gets
   * its ACK back and calls `provideOutOfBandAck(recipientId)`, which
   * broadcasts the TX. An invoice with an endpoint is `INVALID_PARAMS` with it.
   */
  outOfBand?: boolean;
}

function prepareSend(p: OnchainSendRequestModel & RgbLibWebSendOptions) {
  // The send always syncs; skipSync: true is refused, not ignored.
  if (p.skipSync === true)
    throw new RgbLibWebError(
      'UNSUPPORTED_CAPABILITY',
      'onchainSend always syncs on RGB_L1; skipSync: true is not supported',
      'onchainSend'
    );
  const amount =
    p.amount === undefined ? null : wireU64(p.amount, 'amount', true);
  // WitnessData: amountSat and blinding are u64, as BigInt.
  const witnessData = p.witnessData
    ? {
        amountSat: wireU64(p.witnessData.amountSat, 'witness amount', true),
        blinding:
          p.witnessData.blinding === undefined
            ? null
            : wireU64(p.witnessData.blinding, 'blinding'),
      }
    : null;
  if (p.outOfBand !== undefined && typeof p.outOfBand !== 'boolean')
    throw new ValidationError('outOfBand must be a boolean', 'outOfBand');
  return {
    invoice: p.invoice,
    assetId: p.assetId ?? null,
    amount,
    witnessData,
    outOfBand: p.outOfBand ?? false,
    donation: flag(p.donation, 'donation'),
    feeRate: wireFeeRate(p.feeRate),
    minConfirmations: minConfirmations(p.minConfirmations, 1, 1),
  };
}

/**
 * The schema of the asset a send moves: the invoice's, else the wallet's own
 * record of the asset. An asset the wallet does not know gives `null`, and
 * `sendBegin` reports it.
 */
function schemaOf(
  s: WasmSession,
  invoice: { assetSchema: string | null },
  assetId: string
): string | null {
  if (invoice.assetSchema !== null) return invoice.assetSchema;
  let metadata: unknown;
  try {
    metadata = s.wallet.getAssetMetadata(assetId);
  } catch {
    return null;
  }
  return codec.decodeAssetMetadata(metadata).assetSchema;
}

/** One recipient of a send, checked against its invoice. */
interface ResolvedRecipient {
  asset: string;
  recipientId: string;
  /** The invoice's expiry, or null when it has none. */
  invoiceExpiry: bigint | null;
  /** rgb-lib-wasm's `Recipient`. */
  wire: Record<string, unknown>;
}

/**
 * The Kotlin bridge's invoice checks for one recipient: network, asset
 * override, transport endpoint, the assignment rules (a blank invoice of a
 * UDA moves its token: `NonFungible`, amount 1 or absent) and the expiry
 * margin. Offline: it reads the invoice and the wallet's asset records only.
 */
function resolveRecipient(
  s: WasmSession,
  r: {
    invoice: string;
    assetId: string | null;
    amount: bigint | null;
    witnessData: unknown;
    outOfBand: boolean;
  },
  operation: string
): ResolvedRecipient {
  const invoice = codec.decodeInvoice(s.invoiceData(r.invoice));
  if (invoice.wasmNetwork !== s.wasmNetwork)
    fail('Invoice network does not match wallet');
  if (
    r.assetId !== null &&
    invoice.assetId !== null &&
    r.assetId !== invoice.assetId
  )
    fail('Asset override does not match invoice');
  // rgb-lib-wasm beta.9 pays an invoice with no transport endpoint out of
  // band: the send waits for provideOutOfBandAck, which only RgbLibWeb has,
  // so the caller must ask for it, or the assets stay locked in the send.
  if (invoice.transportEndpoints.length === 0 && !r.outOfBand)
    throw unsupported(
      operation,
      'the invoice has no transport endpoint, so it would be paid out of band; pass outOfBand: true to RgbLibWeb onchainSend to do so'
    );
  if (invoice.transportEndpoints.length > 0 && r.outOfBand)
    fail('outOfBand: the invoice has a transport endpoint');
  const asset = invoice.assetId ?? r.assetId ?? fail('Asset ID is required');
  const n = r.amount;
  if (
    invoice.assignment.type === 'Fungible' &&
    invoice.assignment.amount === 0n &&
    n === null
  )
    fail('Amount is required');
  let assignment: unknown;
  if (
    invoice.assignment.type === 'Any' &&
    schemaOf(s, invoice, asset) === 'Uda'
  ) {
    // rgb-lib makes a blank invoice `Any`; a UDA moves its one token.
    if (n !== null && n !== 1n)
      fail('A UDA is sent whole: amount must be 1 or absent');
    assignment = 'NonFungible';
  } else if (invoice.assignment.type === 'Any') {
    if (n === null || n === 0n) fail('Amount is required');
    assignment = { Fungible: n };
  } else if (invoice.assignment.type === 'Fungible') {
    // As rgb-lib: the caller's amount is sent as given (the invoice's when
    // omitted), and the receiver's amount policy decides whether it is taken.
    assignment =
      n === null ? codec.encodeAssignment(invoice.assignment) : { Fungible: n };
  } else {
    if (n !== null) fail('Amount override is incompatible with invoice');
    assignment = codec.encodeAssignment(invoice.assignment);
  }
  const now = BigInt(Math.floor(Date.now() / 1000));
  if (
    invoice.expirationTimestamp !== null &&
    invoice.expirationTimestamp <=
      now + SEND_EXPIRY_MARGIN_SECONDS + SEND_MIN_LEAD_SECONDS
  )
    fail('Invoice expires too soon');
  return {
    asset,
    recipientId: invoice.recipientId,
    invoiceExpiry: invoice.expirationTimestamp,
    wire: {
      recipientId: invoice.recipientId,
      witnessData: r.witnessData,
      assignment,
      // rgb-lib takes at most one endpoint per invoice
      // (MAX_TRANSPORT_ENDPOINTS = 1); the first is the receiver's choice.
      transportEndpoints: invoice.transportEndpoints.slice(0, 1),
      publicKey: invoice.publicKey,
      encryption: invoice.encryption,
      expirationTimestamp: invoice.expirationTimestamp,
    },
  };
}

/**
 * The transfer expiry rgb-lib's `send` takes: the earliest invoice expiry
 * less the margin to detect the ACK and broadcast, else rgb-lib's default of
 * one hour from now.
 */
function sendExpiry(recipients: readonly ResolvedRecipient[]): bigint {
  const expiries = recipients
    .map((r) => r.invoiceExpiry)
    .filter((e): e is bigint => e !== null);
  if (expiries.length === 0)
    return BigInt(Math.floor(Date.now() / 1000)) + DEFAULT_SEND_EXPIRY_SECONDS;
  return (
    expiries.reduce((min, e) => (e < min ? e : min)) -
    SEND_EXPIRY_MARGIN_SECONDS
  );
}

/** The Kotlin bridge's `send()` up to signing: invoice checks, then begin. */
async function beginSend(
  s: WasmSession,
  v: ReturnType<typeof prepareSend>,
  online: OnlineContext
): Promise<SendBegun> {
  const handle = s.connected();
  const recipient = resolveRecipient(s, v, 'onchainSend');
  const begun = codec.record(
    await s.wallet.sendBegin(
      handle,
      { [recipient.asset]: [recipient.wire] },
      v.donation,
      v.feeRate,
      v.minConfirmations,
      sendExpiry([recipient]),
      online.proxyEndpoint,
      null,
      false,
      s.signal
    ),
    'send begin result'
  );
  return sendBegun(begun);
}

/**
 * rgb-lib's `SendBeginResult`: the PSBT, and the batch transfer the begin
 * recorded (null only for a dry run, which records nothing; no begin here is
 * one).
 */
interface SendBegun {
  psbt: string;
  batchTransferIdx: number | null;
}

function sendBegun(begun: Record<string, unknown>): SendBegun {
  return {
    psbt: codec.str(begun.psbt, 'PSBT'),
    batchTransferIdx:
      begun.batchTransferIdx === null || begun.batchTransferIdx === undefined
        ? null
        : codec.int(begun.batchTransferIdx, 'batch transfer idx', 'i32'),
  };
}

/** What a send begin returns (core `OnchainSendBeginResult`). */
function sendBeginResult(begun: SendBegun): OnchainSendBeginResult {
  if (begun.batchTransferIdx === null)
    throw new RgbLibWebError(
      'INVALID_NATIVE_RESPONSE',
      'The send begin recorded no batch transfer'
    );
  return { psbt: begun.psbt, batchTransferIdx: begun.batchTransferIdx };
}

// ── batch send (core onchainSendBatch, C4) ──────────────────────────────────

/** The checked params of `onchainSendBatch` and `onchainSendBatchBegin`. */
export interface PreparedBatch {
  recipients: {
    invoice: string;
    assetId: string | null;
    amount: bigint | null;
    witnessData: { amountSat: bigint; blinding: bigint | null } | null;
    outOfBand: false;
  }[];
  donation: boolean;
  feeRate: bigint;
  minConfirmations: number;
  expirationTimestamp: bigint | null;
}

/** The recipients of a batch, checked against their invoices, by asset. */
export interface ResolvedBatch {
  recipientMap: Record<string, Record<string, unknown>[]>;
  expiry: bigint;
}

function witnessDataOf(value: unknown, field: string) {
  if (value === undefined || value === null) return null;
  const w = value as { amountSat: AmountInput; blinding?: AmountInput };
  return {
    amountSat: wireU64(w.amountSat, `${field}.amountSat`, true),
    blinding:
      w.blinding === undefined
        ? null
        : wireU64(w.blinding, `${field}.blinding`),
  };
}

/**
 * `onchainSendBatch` in three parts: `prepare` (pure), `resolve` (one
 * offline queued task: decodes every invoice and applies the rules of
 * `onchainSend` to each, so a duplicate recipient or an unknown asset is
 * refused before any network call), then `begin` and `execute` online.
 */
export const onchainSendBatch = {
  prepare(p: OnchainSendBatchRequestModel): PreparedBatch {
    if (!Array.isArray(p.recipients) || p.recipients.length === 0)
      throw new ValidationError(
        'recipients must be a non-empty array',
        'recipients'
      );
    const recipients = p.recipients.map((r: unknown, i) => {
      const field = `recipients[${i}]`;
      if (typeof r !== 'object' || r === null)
        throw new ValidationError(`${field} must be an object`, field);
      const x = r as Record<string, unknown>;
      if (typeof x.invoice !== 'string' || x.invoice.length === 0)
        throw new ValidationError(
          `${field}.invoice must be a non-empty string`,
          `${field}.invoice`
        );
      // Absent: undefined or null, as on React Native (`nullableString`).
      if (
        x.assetId !== undefined &&
        x.assetId !== null &&
        (typeof x.assetId !== 'string' || x.assetId.length === 0)
      )
        throw new ValidationError(
          `${field}.assetId must be a non-empty string`,
          `${field}.assetId`
        );
      return {
        invoice: x.invoice,
        assetId: (x.assetId as string | undefined) ?? null,
        amount:
          x.amount === undefined
            ? null
            : wireU64(x.amount as AmountInput, `${field}.amount`, true),
        witnessData: witnessDataOf(x.witnessData, `${field}.witnessData`),
        outOfBand: false as const,
      };
    });
    // Bounds in `resolve`: they depend on the invoices' expiry.
    const expiresAt = p.expirationTimestamp;
    if (
      expiresAt !== undefined &&
      (!Number.isSafeInteger(expiresAt) || expiresAt < 1)
    )
      throw new ValidationError(
        'expirationTimestamp must be a positive integer of Unix seconds',
        'expirationTimestamp'
      );
    return {
      recipients,
      donation: flag(p.donation, 'donation'),
      feeRate: wireFeeRate(p.feeRate),
      minConfirmations: minConfirmations(p.minConfirmations, 1, 1),
      expirationTimestamp: expiresAt === undefined ? null : BigInt(expiresAt),
    };
  },
  resolve(s: WasmSession, v: PreparedBatch): ResolvedBatch {
    const seen = new Set<string>();
    const resolved = v.recipients.map((r, i) => {
      const one = resolveRecipient(s, r, 'onchainSendBatch');
      if (seen.has(one.recipientId))
        fail(
          `recipients[${i}]: recipient ${one.recipientId} appears more than once`
        );
      seen.add(one.recipientId);
      return one;
    });
    // One entry per asset, recipients in the given order.
    const recipientMap: Record<string, Record<string, unknown>[]> = {};
    for (const r of resolved) (recipientMap[r.asset] ??= []).push(r.wire);
    // rgb-lib's bounds, before any network call.
    if (v.expirationTimestamp !== null)
      validateSendExpiration(Number(v.expirationTimestamp), {
        invoiceExpirations: resolved.map((r) =>
          r.invoiceExpiry === null ? null : Number(r.invoiceExpiry)
        ),
        donation: v.donation,
      });
    return {
      recipientMap,
      expiry: v.expirationTimestamp ?? sendExpiry(resolved),
    };
  },
  async begin(
    s: WasmSession,
    v: PreparedBatch,
    batch: ResolvedBatch,
    online: OnlineContext
  ): Promise<SendBegun> {
    const begun = codec.record(
      await s.wallet.sendBegin(
        s.connected(),
        batch.recipientMap,
        v.donation,
        v.feeRate,
        v.minConfirmations,
        batch.expiry,
        online.proxyEndpoint,
        null,
        false,
        s.signal
      ),
      'send begin result'
    );
    return sendBegun(begun);
  },
  /** Begins and reserves (`onchainSendBatchBegin`). */
  async beginReserving(
    s: WasmSession,
    v: PreparedBatch,
    batch: ResolvedBatch,
    online: OnlineContext
  ): Promise<OnchainSendBeginResult> {
    return sendBeginResult(await this.begin(s, v, batch, online));
  },
  /** rgb-lib-wasm's `send`: begin, sign, end, as `createUtxos`. */
  async execute(
    s: WasmSession,
    v: PreparedBatch,
    batch: ResolvedBatch,
    online: OnlineContext
  ) {
    return codec.publicOperation(
      codec.decodeOperation(
        await s.wallet.send(
          s.connected(),
          batch.recipientMap,
          v.donation,
          v.feeRate,
          v.minConfirmations,
          batch.expiry,
          online.proxyEndpoint,
          s.signal
        )
      )
    );
  },
};

export const onchainSend = operation({
  prepare: prepareSend,
  /** rgb-lib-wasm's `send`, after the invoice checks of `beginSend`. */
  async execute(s: WasmSession, v, online: OnlineContext) {
    const handle = s.connected();
    const recipient = resolveRecipient(s, v, 'onchainSend');
    return codec.publicOperation(
      codec.decodeOperation(
        await s.wallet.send(
          handle,
          { [recipient.asset]: [recipient.wire] },
          v.donation,
          v.feeRate,
          v.minConfirmations,
          sendExpiry([recipient]),
          online.proxyEndpoint,
          s.signal
        )
      )
    );
  },
});

// ── externally approved flows (begin, sign elsewhere, end) ──────────────────

/** What `burnBegin` shows before approval, and what recovery needs. */
export interface BurnBeginResult extends EstimateFeeResult {
  /** The unsigned PSBT (base64) to show and sign. */
  psbt: string;
  txid: string;
  /** For `failTransfers` if the burn is not approved. */
  batchTransferIdx: number;
}

export function signedPsbtOf(p: { signedPsbt: string }): string {
  if (typeof p.signedPsbt !== 'string' || p.signedPsbt.length === 0)
    throw new ValidationError(
      'signedPsbt must be a non-empty string',
      'signedPsbt'
    );
  return p.signedPsbt;
}

/**
 * A transfer that left `Initiated` through its end: the end ran. Since beta.9
 * an end refuses any send that is not `Initiated` (`CannotEndTransfer`),
 * also one still `WaitingCounterparty` after an end whose answer was lost
 * (a non-donation send waits for the recipients' ACK there).
 */
const SUBMITTED = new Set([
  'WaitingCounterparty',
  'WaitingBroadcast',
  'WaitingConfirmations',
  'Settled',
]);

/**
 * Ends an operation so the same signed PSBT can be submitted again after an
 * interruption. The runtime refuses to end a transfer that already moved on;
 * if the history shows this very operation as submitted, that is its result.
 */
async function endOnce(
  s: WasmSession,
  signedPsbt: string,
  kind: 'Send' | 'Burn' | 'Inflation',
  end: () => Promise<unknown>
): Promise<OperationEndResult> {
  try {
    return codec.publicOperation(codec.decodeOperation(await end()));
  } catch (error) {
    if (!isCannotEndTransfer(error)) throw error;
    const { txid } = summarizePsbt(signedPsbt);
    const submitted = codec
      .decodeTransfers(s.wallet.listTransfers('AnyOrNone', { Txid: txid }))
      .find(
        (t) => t.txid === txid && t.kind === kind && SUBMITTED.has(t.status)
      );
    if (!submitted) throw error;
    // The transfers keep no entropy: the result leaves it out.
    return { txid, batchTransferIdx: submitted.batchTransferIdx };
  }
}

export const createUtxosBegin = operation({
  prepare: createUtxos.prepare as (
    p: CreateUtxosBeginRequestModel
  ) => ReturnType<typeof createUtxos.prepare>,
  execute: (s: WasmSession, v) => beginCreateUtxos(s, v),
});

/**
 * The ends take no `skipSync` in beta.9: the flag of the core model is still
 * checked, and has no effect, as on React Native.
 */
export const createUtxosEnd = operation({
  prepare: (p: CreateUtxosEndRequestModel) => ({
    signedPsbt: signedPsbtOf(p),
    skipSync: skipSyncOf(p.skipSync),
  }),
  async execute(s: WasmSession, v) {
    return codec.int(
      await s.wallet.createUtxosEnd(s.connected(), v.signedPsbt),
      'created UTXOs',
      'u8'
    );
  },
});

export const sendBtcBegin = operation({
  prepare: sendBtc.prepare,
  execute: (s: WasmSession, v) => beginSendBtc(s, v),
});

export const sendBtcEnd = operation({
  prepare: (p: SendBtcEndRequestModel) => ({
    signedPsbt: signedPsbtOf(p),
    skipSync: skipSyncOf(p.skipSync),
  }),
  async execute(s: WasmSession, v) {
    return codec.str(
      await s.wallet.sendBtcEnd(s.connected(), v.signedPsbt),
      'txid'
    );
  },
});

export const listPendingVanillaTxs = {
  execute: (s: WasmSession) =>
    codec.decodePendingVanillaTxs(s.wallet.listPendingVanillaTxs()),
};

/**
 * The runtime aborts in memory, then flushes. If the flush fails, the inputs
 * are already released in memory and the runtime would refuse a second
 * abort, so a retry only flushes. It still aborts if a new begin built the
 * same transaction in between.
 */
export const abortPendingVanillaTx = {
  prepare(txid: string) {
    if (typeof txid !== 'string' || !/^[0-9a-fA-F]{64}$/.test(txid))
      throw new ValidationError('txid must be 64 hex characters', 'txid');
    return txid.toLowerCase();
  },
  async execute(s: WasmSession, txid: string): Promise<void> {
    const isPending = () =>
      listPendingVanillaTxs.execute(s).some((tx) => tx.txid === txid);
    const wasPending = isPending();
    const onlySave = s.unsavedAborts.has(txid) && !wasPending;
    if (!onlySave) {
      try {
        await s.wallet.abortPendingVanillaTx(txid);
      } catch (error) {
        // Gone from the list: the abort is done in memory, its save failed.
        if (wasPending && !isPending()) s.unsavedAborts.add(txid);
        throw error;
      }
    }
    s.unsavedAborts.add(txid);
    await s.persisted(undefined);
    s.unsavedAborts.delete(txid);
  },
};

export const onchainSendBegin = operation({
  prepare: prepareSend,
  execute: async (s: WasmSession, v, online: OnlineContext) =>
    sendBeginResult(await beginSend(s, v, online)),
});

export const onchainSendEnd = operation({
  prepare: (p: SendAssetEndRequestModel) => ({
    signedPsbt: signedPsbtOf(p),
    skipSync: skipSyncOf(p.skipSync),
  }),
  async execute(s: WasmSession, v) {
    try {
      return await endOnce(s, v.signedPsbt, 'Send', () =>
        s.wallet.sendEnd(s.connected(), v.signedPsbt)
      );
    } catch (error) {
      if (rgbLibWasmErrorCode(messageOf(error)) !== 'SEND_CANCELLED')
        throw error;
      throw await releaseCancelledSend(s, v.signedPsbt, error);
    }
  },
});

/**
 * Marks an error whose operation still changed the wallet before it failed,
 * so the backend queues the automatic VSS upload as for a success.
 */
export const CHANGED_WALLET: unique symbol = Symbol(
  'rgb-sdk-web.changedWallet'
);

/** Whether an operation that failed with `error` changed the wallet. */
export function changedWallet(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { [CHANGED_WALLET]?: unknown })[CHANGED_WALLET] === true
  );
}

/**
 * A cancelled send can never complete, but `onchainSendBegin` saved it as
 * `Initiated`, which keeps its inputs reserved: refresh skips it, and only
 * `failTransfers` releases it. Fail it here, so a new send can use the inputs.
 * The result is always `SEND_CANCELLED`: a cleanup that fails only changes
 * what its message says to do.
 */
async function releaseCancelledSend(
  s: WasmSession,
  signedPsbt: string,
  cause: unknown
): Promise<RgbLibWebError> {
  let detail: string;
  let released = false;
  let batchTransferIdx: number | undefined;
  try {
    const { txid } = summarizePsbt(signedPsbt);
    const initiated = codec
      .decodeTransfers(s.wallet.listTransfers('AnyOrNone', { Txid: txid }))
      .find(
        (t) => t.txid === txid && t.kind === 'Send' && t.status === 'Initiated'
      );
    if (!initiated) {
      detail = 'nothing was reserved';
    } else {
      batchTransferIdx = initiated.batchTransferIdx;
      released = codec.bool(
        await s.wallet.failTransfers(
          s.connected(),
          batchTransferIdx,
          false,
          true
        ),
        'fail transfers result'
      );
      detail = released
        ? 'its inputs were released'
        : `its inputs were not released: call failTransfers({ batchTransferIdx: ${batchTransferIdx} })`;
    }
  } catch {
    detail =
      batchTransferIdx === undefined
        ? 'release its inputs with failTransfers() for its batch transfer'
        : `release its inputs with failTransfers({ batchTransferIdx: ${batchTransferIdx} })`;
  }
  const error = new RgbLibWebError(
    'SEND_CANCELLED',
    `The send was cancelled: its signed transaction was revoked after a failed consignment post, so it can never complete. Begin a new send; ${detail}`,
    'onchainSendEnd',
    asCause(cause)
  );
  if (released) Object.defineProperty(error, CHANGED_WALLET, { value: true });
  return error;
}

export const inflateBegin = operation({
  prepare: inflate.prepare,
  execute: (s: WasmSession, v) => beginInflate(s, v),
});

export const inflateEnd = operation({
  prepare: (p: InflateEndRequestModel) => signedPsbtOf(p),
  execute: (s: WasmSession, signedPsbt) =>
    endOnce(s, signedPsbt, 'Inflation', () =>
      s.wallet.inflateEnd(s.connected(), signedPsbt)
    ),
});

export const burnBegin = operation({
  prepare: burn.prepare,
  async execute(s: WasmSession, v): Promise<BurnBeginResult> {
    const begun = codec.record(
      await s.wallet.burnBegin(
        s.connected(),
        v.assetId,
        v.amount,
        v.burnReason,
        v.feeRate,
        v.minConfirmations,
        false,
        s.signal
      ),
      'burn begin result'
    );
    const psbt = codec.str(begun.psbt, 'PSBT');
    return {
      psbt,
      batchTransferIdx: codec.int(
        begun.batchTransferIdx,
        'batch transfer idx',
        'i32'
      ),
      ...summarizePsbt(psbt),
    };
  },
});

export const burnEnd = operation({
  prepare: (p: { signedPsbt: string }) => signedPsbtOf(p),
  execute: (s: WasmSession, signedPsbt): Promise<OperationEndResult> =>
    endOnce(s, signedPsbt, 'Burn', () =>
      s.wallet.burnEnd(s.connected(), signedPsbt)
    ),
});

/**
 * The one consignment of `transfers`, or `CONSIGNMENT_NOT_FOUND`: none of them
 * has one yet, or they hold different ones. Transfers of one batch share it.
 */
function uniqueConsignment(
  s: WasmSession,
  transfers: readonly { idx: number }[],
  operation: string
): Uint8Array {
  const found: Uint8Array[] = [];
  for (const t of transfers) {
    const bytes = codec.decodeConsignmentBytes(s.wallet.getConsignment(t.idx));
    if (bytes && !found.some((b) => sameBytes(b, bytes))) found.push(bytes);
  }
  if (found.length !== 1)
    throw new RgbLibWebError(
      'CONSIGNMENT_NOT_FOUND',
      found.length === 0
        ? 'No consignment for this transfer'
        : 'No unique consignment for this transfer',
      operation
    );
  return found[0]!;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

/**
 * `ConsignmentApi.getConsignment`: the consignment of the transfer of
 * `assetId` in `txid` as base64, as on React Native: the one sent for a send,
 * burn or mint, the received and validated one for a receive. A transfer
 * without one is `CONSIGNMENT_NOT_FOUND`.
 */
export const getConsignment = {
  prepare(assetId: unknown, txid: unknown) {
    validateConsignmentLookup(assetId as string, txid as string);
    return { assetId: assetId as string, txid: (txid as string).toLowerCase() };
  },
  execute(s: WasmSession, v: { assetId: string; txid: string }): string {
    const transfers = codec.decodeTransfers(
      s.wallet.listTransfers({ Id: v.assetId }, { Txid: v.txid })
    );
    return codec.encodeBase64(
      uniqueConsignment(s, transfers, 'getConsignment')
    );
  },
};

/** `IndexerCheckApi.checkIndexerUrl`: Esplora only in the browser. */
export const checkIndexerUrl = {
  prepare(url: unknown): string {
    if (typeof url !== 'string' || url.length === 0)
      throw new ValidationError('url must be a non-empty string', 'url');
    if (/^(ssl|tcp):\/\//.test(url))
      throw new RgbLibWebError(
        'UNSUPPORTED_CAPABILITY',
        'checkIndexerUrl: the electrum indexer is not available in the browser; use an Esplora URL',
        'checkIndexerUrl'
      );
    return url;
  },
  async execute(s: WasmSession, url: string): Promise<IndexerUrlInfo> {
    return {
      indexerProtocol: codec.decodeIndexerProtocol(
        await s.checkIndexerUrl(url)
      ),
    };
  },
};

export const signPsbt = {
  prepare(psbt: unknown, mnemonic?: unknown): string {
    if (mnemonic !== undefined)
      throw new ValidationError(
        'signPsbt signs with the keys of this wallet and takes no mnemonic',
        'mnemonic'
      );
    summarizePsbt(psbt);
    return psbt as string;
  },
  execute: (s: WasmSession, psbt: string) => s.sign(psbt),
};

export const estimateFee = (psbt: unknown): EstimateFeeResult => {
  const { fee, vbytes, feeRate } = summarizePsbt(psbt);
  return { fee, vbytes, feeRate };
};

export const failTransfers = operation({
  prepare: (p: FailTransfersRequest) => ({
    batchTransferIdx:
      p.batchTransferIdx === undefined
        ? null
        : integer(p.batchTransferIdx, 'batchTransferIdx', 1, 0x7fffffff),
    noAssetOnly: p.noAssetOnly ?? false,
    skipSync: skipSyncOf(p.skipSync),
  }),
  async execute(s: WasmSession, v) {
    return codec.bool(
      await s.wallet.failTransfers(
        s.connected(),
        v.batchTransferIdx,
        v.noAssetOnly,
        v.skipSync
      ),
      'fail transfers result'
    );
  },
});

// ── history ─────────────────────────────────────────────────────────────────

export const listTransfers = {
  prepare(assetId: string | undefined) {
    if (assetId !== undefined && typeof assetId !== 'string')
      throw new ValidationError('assetId must be a string', 'assetId');
    // AssetFilter: "AnyOrNone" (also transfers with no asset yet) or { Id }.
    return assetId === undefined ? 'AnyOrNone' : { Id: assetId };
  },
  execute: (s: WasmSession, filter: unknown) =>
    codec
      .decodeTransfers(s.wallet.listTransfers(filter, 'All'))
      .map(codec.publicTransfer),
};

export const listTransactions = {
  async execute(s: WasmSession, skipSync: boolean) {
    return codec
      .decodeTransactions(
        await s.wallet.listTransactions(s.readHandle(skipSync), skipSync)
      )
      .map(codec.publicTransaction);
  },
};

/** Pending incoming transfers only: no send or burn is progressed. */
const INCOMING_REFRESH = [
  'WaitingCounterparty',
  'WaitingSafeHeight',
  'WaitingBroadcast',
  'WaitingConfirmations',
].map((status) => ({ status, incoming: true }));

export const getReceivedMint = {
  prepare(recipientId: unknown): string {
    if (
      typeof recipientId !== 'string' ||
      recipientId.length === 0 ||
      recipientId.length > 1024
    )
      throw new ValidationError(
        'recipientId must be a non-empty string',
        'recipientId'
      );
    return recipientId;
  },
  async execute(s: WasmSession, recipientId: string, refreshIncoming: boolean) {
    if (refreshIncoming) {
      const refreshed = codec.decodeRefresh(
        await s.wallet.refresh(
          s.connected(),
          null,
          INCOMING_REFRESH,
          false,
          s.signal
        )
      );
      // Refresh reports a per-transfer failure in its result, not as an error:
      // a failed check of this receive must reject, not read as a pending mint.
      const batches = new Set(
        codec
          .decodeTransfers(s.wallet.listTransfers('AnyOrNone', 'All'))
          .filter((t) => t.recipientId === recipientId)
          .map((t) => t.batchTransferIdx)
      );
      const failure = refreshed.find(
        (item) => item.failure && batches.has(item.batchTransferIdx)
      )?.failure;
      if (failure)
        throw new RgbLibWebError(
          'NATIVE_ERROR',
          `${failure.name}: ${failure.message}`,
          'getReceivedMint'
        );
    }
    const mint = codec.decodeReceivedMints(
      s.wallet.getReceivedMint(recipientId)
    );
    if (!mint) return undefined;
    return { ...mint, assetId: receivedMintAssetId(s, recipientId, mint.opid) };
  },
};

/**
 * The asset of the consignment the runtime checked for this mint, as on React
 * Native: rgb-lib's ReceivedMint does not carry it, and an any-asset receive
 * is linked to its asset only once the lock is found. The opid ties the
 * consignment read here to the checked mint; inspecting it does not validate
 * it again.
 */
function receivedMintAssetId(
  s: WasmSession,
  recipientId: string,
  opid: string
): string {
  const transfers = codec
    .decodeTransfers(s.wallet.listTransfers('AnyOrNone', 'All'))
    .filter((t) => t.recipientId === recipientId);
  const consignment = uniqueConsignment(s, transfers, 'getReceivedMint');
  const assetId = codec.inspectedMintAsset(
    s.inspectConsignment(consignment, 'Terminals'),
    opid
  );
  if (assetId === undefined)
    throw new RgbLibWebError(
      'CONSIGNMENT_NOT_FOUND',
      'No consignment carries this received mint',
      'getReceivedMint'
    );
  return assetId;
}

/** rgb-lib's `RefreshTransferStatus` values: core's `RefreshFilterStatus`. */
const REFRESH_FILTER_STATUSES = [
  'WaitingCounterparty',
  'WaitingSafeHeight',
  'WaitingBroadcast',
  'WaitingConfirmations',
] as const satisfies readonly RefreshFilterStatus[];

/** A checked `refresh()` call: rgb-lib's `refresh(assetId, filter, skipSync)`. */
export interface PreparedRefresh {
  assetId: string | null;
  filter: { status: string; incoming: boolean }[];
  skipSync: boolean;
}

export const refresh = {
  /** Core `RefreshOptions`; an unknown filter status is INVALID_PARAMS. */
  prepare(o: RefreshOptions | null | undefined): PreparedRefresh {
    const assetId = o?.assetId ?? null;
    if (assetId !== null && (typeof assetId !== 'string' || !assetId))
      throw new ValidationError(
        'assetId must be a non-empty string',
        'assetId'
      );
    const given: unknown = o?.filter ?? [];
    if (!Array.isArray(given))
      throw new ValidationError('filter must be an array', 'filter');
    const filter = given.map((f: unknown, i) => {
      const { status, incoming } = (f ?? {}) as Record<string, unknown>;
      if (
        typeof status !== 'string' ||
        !(REFRESH_FILTER_STATUSES as readonly string[]).includes(status)
      )
        throw new ValidationError(
          `filter[${i}].status must be one of ${REFRESH_FILTER_STATUSES.join(', ')}`,
          'filter'
        );
      if (typeof incoming !== 'boolean')
        throw new ValidationError(
          `filter[${i}].incoming must be a boolean`,
          'filter'
        );
      return { status, incoming };
    });
    return { assetId, filter, skipSync: skipSyncOf(o?.skipSync) };
  },
  async execute(s: WasmSession, v: PreparedRefresh) {
    return codec.publicRefresh(
      codec.decodeRefresh(
        await s.wallet.refresh(
          s.connected(),
          v.assetId,
          v.filter,
          v.skipSync,
          s.signal
        )
      )
    );
  },
};

/** `refreshWallet()`: every pending transfer, after a sync. */
export const REFRESH_ALL: PreparedRefresh = Object.freeze({
  assetId: null,
  filter: [],
  skipSync: false,
}) as PreparedRefresh;

// ── VSS backup (ADR-0003) ───────────────────────────────────────────────────

/** The network and witness version a derived VSS store is named after. */
export interface VssProfile {
  network: string;
  witnessVersion: string;
}

/**
 * Store of a derived VSS identity: one per network and witness version, as on
 * React Native (`…_rn`), so wallets of one mnemonic never share a store.
 */
export function webVssStoreId(
  masterFingerprint: string,
  profile: VssProfile
): string {
  return `wallet_${masterFingerprint}_${profile.network}_${profile.witnessVersion}_web`;
}

/**
 * The VSS signing key of a derived identity, as in wdk-wallet-rgb:
 * HMAC-SHA256(key = "utexo-vss-signing-key-v1", message = the 64-byte BIP-39
 * seed). The seed is the one rgb-lib derives the wallet keys from: the English
 * mnemonic, words joined by one space, and an empty passphrase. 64 hex chars.
 */
export function deriveVssSigningKey(mnemonic: string): string {
  const seed = seedFromMnemonic(mnemonic.trim().split(/\s+/).join(' '));
  try {
    return bytesToHex(hmac(sha256, utf8ToBytes(VSS_SIGNING_KEY_DOMAIN), seed));
  } finally {
    seed.fill(0);
  }
}

const VSS_SIGNING_KEY_DOMAIN = 'utexo-vss-signing-key-v1';

/**
 * Configures VSS on the opened wallet, inside the open task. The derived
 * signing key goes straight to the runtime and is not kept here. Returns the
 * identity's `vssTargetId`, or undefined when VSS is off: a derived identity
 * needs the mnemonic, so a watch-only wallet stays off unless it has an
 * explicit `vss` config.
 */
export function configureVss(
  s: WasmSession,
  setting: VssSetting,
  mnemonic: string | null,
  profile: VssProfile
): string | undefined {
  if (setting.kind === 'off') return undefined;
  if (setting.kind === 'explicit') {
    const c = setting.config;
    configureVssBackup(s, c.serverUrl, c.storeId, c.signingKey);
    return vssTargetId(c.serverUrl, c.storeId, c.signingKey);
  }
  if (mnemonic === null) return undefined;
  const storeId = webVssStoreId(s.masterFingerprint, profile);
  const key = deriveVssSigningKey(mnemonic);
  configureVssBackup(s, setting.serverUrl, storeId, key);
  return vssTargetId(setting.serverUrl, storeId, key);
}

/** The runtime takes the key as bytes; the copy is zeroed after the call. */
function configureVssBackup(
  s: WasmSession,
  serverUrl: string,
  storeId: string,
  signingKeyHex: string
): void {
  const key = hexToBytes(signingKeyHex);
  try {
    s.wallet.configureVssBackup(serverUrl, storeId, key);
  } finally {
    key.fill(0);
  }
}

export const backupToVss = {
  /** Uploads now; the new server version. */
  execute: async (s: WasmSession) =>
    codec.decodeVssVersion(await s.wallet.backupToStore()),
};

export const autoBackup = {
  /** Uploads only when the wallet changed since the last backup. */
  async execute(s: WasmSession): Promise<number | null> {
    const version = await s.wallet.ensureInitialBackup();
    return version === null ? null : codec.decodeVssVersion(version);
  },
};

/** Options of `restoreFromVss`, checked before admission. */
export const restoreFromVss = {
  prepare(options: unknown): { overwrite: boolean } {
    if (options === undefined) return { overwrite: false };
    if (typeof options !== 'object' || options === null)
      throw new ValidationError(
        'restoreFromVss options must be an object',
        'options'
      );
    const { overwrite } = options as { overwrite?: unknown };
    if (overwrite !== undefined && typeof overwrite !== 'boolean')
      throw new ValidationError('overwrite must be a boolean', 'overwrite');
    return { overwrite: overwrite === true };
  },
  /**
   * Replaces the local state with the server copy. Unless `overwrite`, a
   * wallet with local data is refused, so a restore never wipes newer local
   * state by accident. The runtime flushes the restored state to IndexedDB
   * before it resolves. Resolves with the server version if stable across the
   * restore. An unavailable or changing version is unknown.
   */
  async execute(
    s: WasmSession,
    prepared: { overwrite: boolean }
  ): Promise<{ version: number | null }> {
    await refuseLocalData(s, prepared.overwrite, 'restoreFromVss');
    // beta.9 returns no version. A concurrent writer can advance the store
    // after the download, so the post-restore version alone is not proof.
    const before = await storeVersion(s);
    await s.wallet.restoreFromStore();
    const after = before === null ? null : await storeVersion(s);
    return { version: before === after ? after : null };
  },
};

/** The current server version; null when it cannot be read. */
async function storeVersion(s: WasmSession): Promise<number | null> {
  try {
    return (await vssBackupInfo.execute(s)).serverVersion ?? null;
  } catch {
    return null;
  }
}

/**
 * True when the local wallet has anything a restore would replace: assets,
 * transfers, UTXOs or transactions. Reads local state only, no sync.
 */
export async function hasLocalData(s: WasmSession): Promise<boolean> {
  const assets = codec.decodeAssets(s.wallet.listAssets([]));
  if (
    assets.nia.length + assets.ifa.length + assets.bfa.length > 0 ||
    codec.decodeTransfers(s.wallet.listTransfers('AnyOrNone', 'All')).length > 0
  )
    return true;
  // Offline reads: no online handle, no sync.
  if (
    codec.decodeUnspents(await s.wallet.listUnspents(null, false, true)).length
  )
    return true;
  return (
    codec.decodeTransactions(await s.wallet.listTransactions(null, true))
      .length > 0
  );
}

/** What the server holds for this wallet. */
export const vssBackupInfo = {
  execute: async (s: WasmSession) =>
    codec.decodeVssBackupInfo(await s.wallet.backupStoreInfo()),
};

/** RN parity: a backup without a nonempty password is INVALID_CONFIG. */
function backupPassword(params: unknown, operation: string): string {
  const password = (params as { password?: unknown }).password;
  if (typeof password !== 'string' || password.length === 0)
    throw new RgbLibWebError(
      'INVALID_CONFIG',
      `${operation} requires a nonempty password`,
      operation
    );
  return password;
}

function backupParams(params: unknown, operation: string): object {
  if (typeof params !== 'object' || params === null)
    throw new RgbLibWebError(
      'INVALID_CONFIG',
      `${operation} needs a params object`,
      operation
    );
  return params;
}

/** rgb-lib's "changed since the last backup" flag (`backupInfo()`). */
export function backupChanged(s: WasmSession): boolean {
  return s.wallet.backupInfo() === true;
}

/** `BackupExportApi.exportBackup`: the encrypted backup, as an owned copy. */
export const exportBackup = {
  prepare(params: unknown): { password: string } {
    return {
      password: backupPassword(
        backupParams(params, 'exportBackup'),
        'exportBackup'
      ),
    };
  },
  async execute(s: WasmSession, prepared: { password: string }) {
    const bytes = codec.decodeBackupBytes(s.wallet.backup(prepared.password));
    // backup() records the backup time and queues a save: flush it first.
    return s.persisted(bytes);
  },
};

/** `BackupRestoreApi.restoreBackup`, between init() and the first connection. */
export const restoreBackup = {
  prepare(params: unknown): {
    bytes: Uint8Array;
    password: string;
    overwrite: boolean;
  } {
    const owned = backupParams(params, 'restoreBackup') as {
      bytes?: unknown;
      overwrite?: unknown;
    };
    const { bytes, overwrite } = owned;
    if (!(bytes instanceof Uint8Array) || bytes.length === 0)
      throw new RgbLibWebError(
        'INVALID_CONFIG',
        'restoreBackup requires bytes: a nonempty Uint8Array',
        'restoreBackup'
      );
    const password = backupPassword(owned, 'restoreBackup');
    if (overwrite !== undefined && typeof overwrite !== 'boolean')
      throw new ValidationError('overwrite must be a boolean', 'overwrite');
    // An owned copy: the caller's buffer may change before the task runs.
    return {
      bytes: new Uint8Array(bytes),
      password,
      overwrite: overwrite === true,
    };
  },
  /**
   * rgb-lib-wasm 1.0.0-beta.9 has no restore into an open wallet: its
   * `restoreBackup(bytes, password, dataDir)` writes only into a data
   * directory that holds no wallet of the backup's fingerprint, and opening
   * this wallet already saved one there. So the restore is refused; the
   * checks of the params and of local data still run first.
   */
  async execute(
    s: WasmSession,
    prepared: { bytes: Uint8Array; password: string; overwrite: boolean }
  ): Promise<void> {
    await refuseLocalData(s, prepared.overwrite, 'restoreBackup');
    throw unsupported(
      'restoreBackup',
      'rgb-lib-wasm 1.0.0-beta.8 restores a backup file only before the wallet is opened; use RgbLibWeb.restoreBackup({ bytes, password }, config) before RgbLibWeb.create(config), or restoreFromVss()'
    );
  },
};

async function refuseLocalData(
  s: WasmSession,
  overwrite: boolean,
  operation: string
) {
  if (!overwrite && (await hasLocalData(s)))
    throw new RgbLibWebError(
      'WALLET_INVALID_STATE',
      'This wallet already has local data; pass { overwrite: true } to replace it with the backup',
      operation
    );
}
