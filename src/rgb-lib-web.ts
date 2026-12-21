// Public API: the RgbLibWeb class, the 30 SharedWalletApi methods of core
// contract v2, burn (BurnApi), consignments (ConsignmentApi), contract
// metadata (AssetMetadataApi), the indexer check (IndexerCheckApi), drain and
// cleanup (WalletMaintenanceApi) and the backup extensions (BackupExportApi,
// BackupRestoreApi, VssBackupApi, VssRestoreApi, VssBackupInfoApi). Each method passes through `backend.guarded()`
// (synchronous argument errors become rejected Promises) to RgbLibWebBackend;
// no wallet logic here. The static `inspectConsignment()`,
// `validateConsignment()` and `validateConsignmentOffchain()` need no wallet
// (`consignment.ts`).
// Called by: apps and the UTEXOWallet facade. Depends on: `backend.ts`,
// `config.ts`, `consignment.ts`.

import type { RgbLibWebVssBackupInfo } from './vss-state.js';
import type {
  AssetMetadata,
  AssetMetadataApi,
  BurnApi,
  BurnParams,
  OperationEndResult,
  ConsignmentApi,
  CreateUtxosBeginRequestModel,
  DrainToParams,
  EngineCapabilities,
  FailTransfersRequest,
  IBeginEndFlows,
  IPendingVanillaTxs,
  IndexerCheckApi,
  IndexerUrlInfo,
  IPsbtSigning,
  InflateAssetIfaRequestModel,
  IssueAssetIfaRequestModel,
  IssueAssetNiaRequestModel,
  ListAssetsOptions,
  OnchainReceiveParams,
  OnchainSendBatchRequestModel,
  OnchainSendBeginResult,
  OnchainSendRequestModel,
  ReadOptions,
  ReceiveParams,
  ReceivedMintApi,
  ReceivedMintOptions,
  RefreshOptions,
  SendBtcBeginRequestModel,
  BackupExportApi,
  BackupRestoreApi,
  SharedWalletApi,
  VssBackupApi,
  VssBackupInfoApi,
  VssRestoreApi,
  WalletMaintenanceApi,
} from '@utexo/rgb-sdk-core';
import { RgbLibWebBackend } from './backend.js';
import * as consignments from './consignment.js';
import type {
  CheckProxyUrlOptions,
  ConsignmentData,
  ConsignmentInspection,
  ConsignmentValidation,
  ConsignmentValidationResult,
  FillSpvProofsParams,
  InspectConsignmentOptions,
  RgbLibWebRuntimeOptions,
  SpvProofFill,
  ValidateConsignmentOffchainParams,
  ValidateConsignmentParams,
} from './consignment.js';
import type { RgbLibWebCallOptions } from './backend.js';
import { splitConfig } from './config.js';
import { toPublicError } from './errors.js';
import type {
  PreparedFileRestore,
  RgbLibWebRestoreBackupParams,
} from './file-restore.js';
import { restoreBackup as restoreBackupOp } from './operations.js';
import type { RgbLibWebConfig, RgbLibWebUnlockParams } from './config.js';
import type {
  BurnBeginResult,
  RgbLibWebReceiveOptions,
  RgbLibWebSendOptions,
} from './operations.js';
import type {
  RgbLibWebImportContractOptions,
  RgbLibWebIssueAssetBfaParams,
  RgbLibWebIssueAssetCfaParams,
  RgbLibWebIssueAssetUdaParams,
  RgbLibWebLinkParams,
  RgbLibWebOutOfBandConsignmentOptions,
} from './engine-only.js';

export type {
  BurnBeginResult,
  RgbLibWebReceiveOptions,
  RgbLibWebSendOptions,
} from './operations.js';
export type {
  RgbLibWebImportContractOptions,
  RgbLibWebIssueAssetBfaParams,
  RgbLibWebIssueAssetCfaParams,
  RgbLibWebIssueAssetUdaParams,
  RgbLibWebLinkBeginResult,
  RgbLibWebLinkParams,
  RgbLibWebOutOfBandConsignmentOptions,
} from './engine-only.js';
export type { RgbLibWebCallOptions } from './backend.js';
export type {
  ExportedContract as RgbLibWebExportedContract,
  PsbtInspection as RgbLibWebPsbtInspection,
  WalletDescriptors as RgbLibWebWalletDescriptors,
} from './runtime/codec.js';
export type { RgbLibWebRestoreBackupParams } from './file-restore.js';

/** Params of a call the runtime can stop, with its optional `signal`. */
type Abortable<P> = P & RgbLibWebCallOptions;

/**
 * Core's begin/end flows plus burn. Show what a begin returns, get approval,
 * sign, store the signed PSBT durably, then call the end.
 *
 * If the end is interrupted, call it again with the same signed PSBT:
 * `onchainSendEnd`, `inflateEnd` and `burnEnd` resolve with the result when
 * the operation was already submitted, read from the wallet's transfers and
 * so without `entropy`. To abandon a begun RGB operation, call
 * `failTransfers({ batchTransferIdx })`. To abandon `sendBtcBegin`,
 * `createUtxosBegin` or `drainToBegin`, call `abortPendingVanillaTx(txid)`
 * (see core's
 * `IPendingVanillaTxs` for when it is safe). If its save fails, call it again.
 */
export interface RgbLibWebBeginEndFlows
  extends IBeginEndFlows, IPendingVanillaTxs {
  // The begins take a `signal`: it stops the begin, which then reserves nothing.
  createUtxosBegin(
    params: Abortable<CreateUtxosBeginRequestModel>
  ): Promise<string>;
  /** `outOfBand` (`RgbLibWebSendOptions`) is engine-only. */
  onchainSendBegin(
    params: Abortable<OnchainSendRequestModel & RgbLibWebSendOptions>
  ): Promise<OnchainSendBeginResult>;
  /**
   * Begins `onchainSendBatch` and reserves its inputs; finish it with
   * `onchainSendEnd`, or release it with `failTransfers({ batchTransferIdx })`.
   */
  onchainSendBatchBegin(
    params: Abortable<OnchainSendBatchRequestModel>
  ): Promise<OnchainSendBeginResult>;
  sendBtcBegin(params: Abortable<SendBtcBeginRequestModel>): Promise<string>;
  inflateBegin(params: Abortable<InflateAssetIfaRequestModel>): Promise<string>;
  /** Prepares a burn and reserves its inputs; nothing is signed or sent. */
  burnBegin(params: Abortable<BurnParams>): Promise<BurnBeginResult>;
  /**
   * Broadcasts a burn signed after `burnBegin`. `entropy` is left out when
   * the end is repeated and the result comes from the wallet's transfers.
   */
  burnEnd(params: { signedPsbt: string }): Promise<OperationEndResult>;
  /**
   * Prepares a drain (`drainTo`) and reserves **every** UTXO of the wallet;
   * signing it and calling `drainToEnd` destroys every RGB asset. Rejects
   * with `INVALID_PARAMS` unless `destroyAssets: true`.
   */
  drainToBegin(params: Abortable<DrainToParams>): Promise<string>;
}

/**
 * The RGB_L1 engine for browsers, over `@utexo/rgb-lib-wasm`. It implements
 * the 30 `SharedWalletApi` methods of core contract v2, `burn()`
 * (`BurnApi`), `getConsignment()` (`ConsignmentApi`), `checkIndexerUrl()`,
 * `drainTo()` and `deleteTransfers()` (`WalletMaintenanceApi`) and the backup
 * extensions (ADR-0003):
 * `exportBackup()`, `restoreBackup()` (bytes) and `backupToVss()`,
 * `restoreFromVss()`, `getVssBackupInfo()` (VSS). Static methods need no
 * wallet: `RgbLibWeb.inspectConsignment()`, `RgbLibWeb.validateConsignment()`
 * and `RgbLibWeb.validateConsignmentOffchain()` (unsupported).
 *
 * ```ts
 * import { RgbLibWeb, generateKeys } from '@utexo/rgb-sdk-web';
 *
 * const { mnemonic } = await generateKeys('utexo');
 * const wallet = await RgbLibWeb.create({ network: 'utexo', mnemonic });
 * const balance = await wallet.getBtcBalance();
 * ```
 *
 * Behind the platform-neutral facade:
 *
 * ```ts
 * import { UTEXOWallet } from '@utexo/rgb-sdk';
 *
 * const wallet = new UTEXOWallet({
 *   engine: new RgbLibWeb({ network: 'utexo', mnemonic }),
 * });
 * await wallet.init();
 * ```
 *
 * Construction validates the config only. `init()` loads
 * `@utexo/rgb-lib-wasm` once per page (from `wasmUrl` if set), then opens the
 * wallet and restores its IndexedDB state. Pass `runtime` to use a module the
 * app has already initialized, or a test double. The first operation that needs the network
 * connects with the constructor's connection settings, then the network
 * defaults (regtest has none); `unlock(params)` connects explicitly.
 * Methods the runtime cannot perform reject with `UNSUPPORTED_CAPABILITY`
 * (ADR-0001).
 *
 * One instance per wallet: while it is open, the wallet holds a Web Lock, and
 * opening it again (another tab, or a second instance) rejects with
 * `WALLET_STORAGE_IN_USE` until `destroy()`.
 *
 * Calls the runtime can stop take an `AbortSignal` (`signal`), only in this
 * engine: `unlock()` (second argument), `syncWallet()`, `refresh()`,
 * `refreshWallet()`, `getReceivedMint()`, and the params of `createUtxos`,
 * `sendBtc`, `onchainSend`, `inflate`, `burn` and every begin. A call stopped
 * before it ran, or during its network steps, rejects with `ABORTED` and
 * leaves the wallet as it was; signing, an end and a broadcast are not
 * stopped.
 */
export class RgbLibWeb
  implements
    SharedWalletApi<RgbLibWebUnlockParams | undefined>,
    BurnApi,
    ConsignmentApi,
    AssetMetadataApi,
    IndexerCheckApi,
    ReceivedMintApi,
    WalletMaintenanceApi,
    BackupExportApi,
    BackupRestoreApi,
    VssBackupApi,
    VssRestoreApi,
    VssBackupInfoApi
{
  /** Embedded, never read from core: a newer core must not make this engine claim more. */
  readonly contractVersion = '2' as const;
  readonly protocol = 'RGB_L1' as const;
  /** Signing with this wallet's keys; absent on a watch-only wallet. */
  readonly psbt: IPsbtSigning | undefined;
  /** Prepare, approve and submit as separate steps. */
  readonly beginEnd: RgbLibWebBeginEndFlows;
  private readonly backend: RgbLibWebBackend;

  /**
   * What a consignment holds: the asset, its genesis, and the transitions of
   * the selected bundles (default: the terminal ones). Takes the bytes or the
   * base64 string `getConsignment()` returns. Needs no wallet and no network.
   * It does not validate the consignment, and it does not mean the witness
   * transactions are broadcast.
   */
  static inspectConsignment(
    consignment: ConsignmentData,
    options?: InspectConsignmentOptions & RgbLibWebRuntimeOptions
  ): Promise<ConsignmentInspection> {
    return consignments.inspectConsignment(consignment, options);
  }

  /**
   * Validates a consignment as rgb-lib does, without a wallet: the RGB rules,
   * the witnesses through the Esplora indexer (default: the network's, as for
   * the wallet), BFA mints through `evmRpcUrls`, and the asset's reject list.
   * Pass `txid` for a witness that may not be broadcast yet: it is taken from
   * the consignment. Takes the bytes or the base64 string `getConsignment()`
   * returns.
   *
   * A valid consignment resolves with `valid: true`, its witnesses with their
   * chain status, warnings and, with `inspect`, its inspection. One that is
   * not valid, or not for `expectedAssetId`, or without the `txid` witness,
   * resolves with `valid: false` and an `error` reason. Rejections: bad
   * arguments (`INVALID_PARAMS`, `INVALID_CONFIG`), bytes that are no
   * consignment and an indexer that does not answer as Esplora
   * (`INVALID_PARAMS`, as for the wallet), an abort (`ABORTED`), and
   * network, indexer or EVM failures during the validation (`NATIVE_ERROR`).
   */
  static validateConsignment(
    consignment: ConsignmentData,
    params: ValidateConsignmentParams & RgbLibWebRuntimeOptions
  ): Promise<ConsignmentValidationResult> {
    return consignments.validateConsignment(consignment, params);
  }

  /**
   * Resolves when `proxyUrl` (`rpc(s)://` or `http(s)://`) is an RGB proxy
   * of the protocol version rgb-lib supports; rejects otherwise. Needs no
   * wallet. Engine-only.
   */
  static checkProxyUrl(
    proxyUrl: string,
    options?: CheckProxyUrlOptions & RgbLibWebRuntimeOptions
  ): Promise<void> {
    return consignments.checkProxyUrl(proxyUrl, options);
  }

  /**
   * Adds the SPV proofs the witnesses of a transfer consignment miss, from
   * an Esplora indexer, without a wallet. `consignment` holds the new bytes
   * when a proof was added. Engine-only.
   */
  static fillSpvProofs(
    consignment: ConsignmentData,
    params: FillSpvProofsParams & RgbLibWebRuntimeOptions
  ): Promise<SpvProofFill> {
    return consignments.fillSpvProofs(consignment, params);
  }

  /**
   * Unsupported since `@utexo/rgb-lib-wasm` 1.0.0-beta.8, which removed the
   * offchain validator: after the arguments are checked it rejects with
   * `UNSUPPORTED_CAPABILITY`. Use {@link RgbLibWeb.validateConsignment} (with
   * `txid` for an unbroadcast witness). What it did before:
   *
   * Validates a consignment with the witnesses it bundles, before or after
   * the witness transaction `txid` is broadcast. Needs no wallet, indexer or
   * network, so it does not show that the transaction is (or will be)
   * confirmed, and a BFA history with a mint is `external_anchors` (mints are
   * checked only online). `valid: true` does not show that the consignment
   * proves `txid`: compare `txid` with the witnesses of
   * `inspectConsignment()`. An invalid consignment resolves with
   * `valid: false`; bad arguments reject.
   */
  static validateConsignmentOffchain(
    consignment: ConsignmentData,
    params: ValidateConsignmentOffchainParams & RgbLibWebRuntimeOptions
  ): Promise<ConsignmentValidation> {
    return consignments.validateConsignmentOffchain(consignment, params);
  }

  /**
   * Restores an `exportBackup()` file where `RgbLibWeb.create(config)` opens
   * the wallet: the same data directory, fingerprint and network. Call it
   * before `create()`; the wallet must not be open (WALLET_STORAGE_IN_USE).
   * `config` is the one `create()` gets (only the wallet settings, keys and
   * runtime options are read; nothing connects).
   *
   * The backup must belong to the config (master fingerprint, network,
   * witness version), else INVALID_PARAMS and nothing is written. A wallet
   * already saved there is refused with WALLET_INVALID_STATE unless
   * `overwrite: true`, which replaces it in one IndexedDB write. A wrong
   * password, a damaged file or one made with rgb-lib-wasm 1.0.0-beta.7 or
   * older is INVALID_PARAMS. The restored wallet knows no VSS version: an
   * upload is due, and it conflicts with a server copy until
   * `restoreFromVss()`, so a file never replaces a newer cloud backup.
   *
   * ```ts
   * await RgbLibWeb.restoreBackup({ bytes, password }, config);
   * const wallet = await RgbLibWeb.create(config);
   * ```
   */
  static restoreBackup(
    params: RgbLibWebRestoreBackupParams,
    config: RgbLibWebConfig
  ): Promise<void> {
    let backend: RgbLibWebBackend;
    let prepared: PreparedFileRestore;
    try {
      prepared = restoreBackupOp.prepare(params);
      const split = splitConfig(config);
      backend = new RgbLibWebBackend(split.params, split.keys, split.runtime);
    } catch (error) {
      return Promise.reject(toPublicError(error, 'restoreBackup'));
    }
    return backend.restoreFile(prepared);
  }

  /**
   * Constructs and opens the wallet: `new RgbLibWeb(config)`, then `init()`.
   * The first network operation connects; call `unlock()` first only to pass
   * connection settings that differ from the config's. If `init()` fails, the
   * instance is destroyed and the error is rethrown.
   */
  static async create(config: RgbLibWebConfig): Promise<RgbLibWeb> {
    const wallet = new RgbLibWeb(config);
    try {
      await wallet.init();
    } catch (error) {
      await wallet.destroy().catch(() => undefined);
      throw error;
    }
    return wallet;
  }

  constructor(config: RgbLibWebConfig) {
    const { params, keys, runtime } = splitConfig(config);
    const backend = new RgbLibWebBackend(params, keys, runtime);
    this.backend = backend;
    this.psbt = backend.canSignTransactions
      ? {
          signPsbt: (psbt, mnemonic) =>
            backend.guarded('signPsbt', () => backend.signPsbt(psbt, mnemonic)),
          estimateFee: (psbt) =>
            backend.guarded('estimateFee', () => backend.estimateFee(psbt)),
        }
      : undefined;
    this.beginEnd = {
      createUtxosBegin: (p) =>
        backend.guarded('createUtxosBegin', () => backend.createUtxosBegin(p)),
      createUtxosEnd: (p) =>
        backend.guarded('createUtxosEnd', () => backend.createUtxosEnd(p)),
      onchainSendBegin: (p) =>
        backend.guarded('onchainSendBegin', () => backend.onchainSendBegin(p)),
      onchainSendBatchBegin: (p) =>
        backend.guarded('onchainSendBatchBegin', () =>
          backend.onchainSendBatchBegin(p)
        ),
      onchainSendEnd: (p) =>
        backend.guarded('onchainSendEnd', () => backend.onchainSendEnd(p)),
      sendBtcBegin: (p) =>
        backend.guarded('sendBtcBegin', () => backend.sendBtcBegin(p)),
      sendBtcEnd: (p) =>
        backend.guarded('sendBtcEnd', () => backend.sendBtcEnd(p)),
      listPendingVanillaTxs: () => backend.listPendingVanillaTxs(),
      abortPendingVanillaTx: (txid) =>
        backend.guarded('abortPendingVanillaTx', () =>
          backend.abortPendingVanillaTx(txid)
        ),
      inflateBegin: (p) =>
        backend.guarded('inflateBegin', () => backend.inflateBegin(p)),
      inflateEnd: (p) =>
        backend.guarded('inflateEnd', () => backend.inflateEnd(p)),
      burnBegin: (p) =>
        backend.guarded('burnBegin', () => backend.burnBegin(p)),
      burnEnd: (p) => backend.guarded('burnEnd', () => backend.burnEnd(p)),
      drainToBegin: (p) =>
        backend.guarded('drainToBegin', () => backend.drainToBegin(p)),
      drainToEnd: (p) =>
        backend.guarded('drainToEnd', () => backend.drainToEnd(p)),
    };
  }

  get capabilities(): EngineCapabilities {
    return {
      psbtSigning: this.psbt !== undefined,
      beginEndFlows: this.beginEnd !== undefined,
      canSignTransactions: this.backend.canSignTransactions,
    };
  }

  init() {
    return this.backend.init();
  }
  /**
   * Connects to the indexer and proxy. Explicit fields override the
   * constructor's. `options.signal` stops the connection attempt.
   */
  unlock(params?: RgbLibWebUnlockParams, options?: RgbLibWebCallOptions) {
    return this.backend.guarded('unlock', () =>
      this.backend.unlock(params, 'unlock', options)
    );
  }
  /** rgb-lib's name for {@link unlock}. */
  goOnline(params?: RgbLibWebUnlockParams, options?: RgbLibWebCallOptions) {
    return this.backend.guarded('goOnline', () =>
      this.backend.unlock(params, 'goOnline', options)
    );
  }
  destroy() {
    return this.backend.destroy();
  }
  isDisposed() {
    return this.backend.isDisposed;
  }

  getNetwork() {
    return this.backend.network;
  }
  getNetworkInfo() {
    return this.backend.getNetworkInfo();
  }
  getWalletIdentity() {
    return this.backend.getWalletIdentity();
  }

  getAddress() {
    return this.backend.getAddress();
  }
  getBtcBalance(options?: ReadOptions) {
    return this.backend.guarded('getBtcBalance', () =>
      this.backend.getBtcBalance(options)
    );
  }
  listUnspents(options?: ReadOptions) {
    return this.backend.guarded('listUnspents', () =>
      this.backend.listUnspents(options)
    );
  }
  sendBtc(params: Abortable<SendBtcBeginRequestModel>) {
    return this.backend.guarded('sendBtc', () => this.backend.sendBtc(params));
  }
  createUtxos(
    params: {
      upTo?: boolean;
      num?: number;
      size?: number;
      feeRate?: number;
    } & Abortable<ReadOptions>
  ) {
    return this.backend.guarded('createUtxos', () =>
      this.backend.createUtxos(params)
    );
  }
  estimateFeeRate(blocks: number) {
    return this.backend.guarded('estimateFeeRate', () =>
      this.backend.estimateFeeRate(blocks)
    );
  }

  listAssets(options?: ListAssetsOptions) {
    return this.backend.guarded('listAssets', () =>
      this.backend.listAssets(options)
    );
  }
  getAssetBalance(assetId: string) {
    return this.backend.guarded('getAssetBalance', () =>
      this.backend.getAssetBalance(assetId)
    );
  }
  /**
   * `AssetMetadataApi`: the contract's genesis data (schema, name, precision,
   * supplies as exact `bigint`s, …), as on React Native. Offline.
   */
  getAssetMetadata(assetId: string): Promise<AssetMetadata> {
    return this.backend.guarded('getAssetMetadata', () =>
      this.backend.getAssetMetadata(assetId)
    );
  }
  issueAssetNia(params: IssueAssetNiaRequestModel) {
    return this.backend.guarded('issueAssetNia', () =>
      this.backend.issueAssetNia(params)
    );
  }
  issueAssetIfa(params: IssueAssetIfaRequestModel) {
    return this.backend.guarded('issueAssetIfa', () =>
      this.backend.issueAssetIfa(params)
    );
  }
  inflate(params: Abortable<InflateAssetIfaRequestModel>) {
    return this.backend.guarded('inflate', () => this.backend.inflate(params));
  }
  /**
   * Burns `amount` (base units: a number, bigint or decimal string) of an
   * asset. Signs, so a
   * watch-only wallet rejects with `UNSUPPORTED_CAPABILITY`.
   */
  burn(params: Abortable<BurnParams>) {
    return this.backend.guarded('burn', () => this.backend.burn(params));
  }
  /**
   * The checked BFA mint paying `recipientId`, or `undefined`, with the
   * `assetId` of the consignment the runtime checked (it must hold the mint's
   * `opid`, else `CONSIGNMENT_NOT_FOUND`). Offline unless `refreshIncoming` is
   * set, which first refreshes pending incoming transfers only. Receiving a
   * mint needs the chain's `evmRpcUrls` entry.
   */
  getReceivedMint(
    recipientId: string,
    options?: Abortable<ReceivedMintOptions>
  ) {
    return this.backend.guarded('getReceivedMint', () =>
      this.backend.getReceivedMint(recipientId, options)
    );
  }
  /**
   * `burn` is false on a watch-only or disposed wallet; `consignment` and
   * `bfa` are false on a disposed one.
   */
  async getBfaCapabilities() {
    return this.backend.getBfaCapabilities();
  }
  /**
   * The consignment of the transfer of `assetId` in `txid`, as base64: sent
   * for a send, burn or mint (for a burn, its proof with its history),
   * received and validated for a receive. Works offline. A transfer without
   * one is `CONSIGNMENT_NOT_FOUND`.
   */
  getConsignment(assetId: string, txid: string): Promise<string> {
    return this.backend.guarded('getConsignment', () =>
      this.backend.getConsignment(assetId, txid)
    );
  }
  /**
   * The protocol behind an indexer URL, checked for this wallet's network
   * (`esplora`: the browser has no Electrum). Needs `init()`.
   */
  checkIndexerUrl(url: string): Promise<IndexerUrlInfo> {
    return this.backend.guarded('checkIndexerUrl', () =>
      this.backend.checkIndexerUrl(url)
    );
  }
  /**
   * `RgbLibWebReceiveOptions` (quota, amount policy, encryption) are
   * engine-only. Core's `expirationTimestamp` (absolute, wins over
   * `durationSeconds`) and `transportEndpoints` (one endpoint: rgb-lib-wasm
   * takes one; default the connected proxy) set the invoice's expiry and
   * proxy; `outOfBand: true` makes one with none.
   */
  blindReceive(params: ReceiveParams & RgbLibWebReceiveOptions) {
    return this.backend.guarded('blindReceive', () =>
      this.backend.receive('blindReceive', false, params)
    );
  }
  /**
   * `RgbLibWebReceiveOptions` are engine-only. The result has `address`, which
   * a later witness receive can reuse with `address`.
   */
  witnessReceive(params: ReceiveParams & RgbLibWebReceiveOptions) {
    return this.backend.guarded('witnessReceive', () =>
      this.backend.receive('witnessReceive', true, params)
    );
  }
  decodeRGBInvoice(params: { invoice: string }) {
    return this.backend.guarded('decodeRGBInvoice', () =>
      this.backend.decodeRGBInvoice(params)
    );
  }
  failTransfers(params: FailTransfersRequest) {
    return this.backend.guarded('failTransfers', () =>
      this.backend.failTransfers(params)
    );
  }

  onchainReceive(params: OnchainReceiveParams & RgbLibWebReceiveOptions) {
    return this.backend.guarded('onchainReceive', () =>
      this.backend.onchainReceive(params)
    );
  }
  /**
   * Pays an RGB invoice. `outOfBand: true` (engine-only) pays an invoice
   * with no transport endpoint; see {@link provideOutOfBandAck}.
   */
  onchainSend(
    params: Abortable<OnchainSendRequestModel & RgbLibWebSendOptions>
  ) {
    return this.backend.guarded('onchainSend', () =>
      this.backend.onchainSend(params)
    );
  }

  /**
   * Pays several RGB invoices, of one or more assets, in one Bitcoin
   * transaction (rgb-lib `send` with a recipient map: the recipients of one
   * asset go into one entry). Each recipient follows `onchainSend`'s rules
   * (a blank invoice of a UDA moves its token: amount 1 or absent). An empty
   * list, a recipient that appears twice or an asset that the invoice and
   * `assetId` do not name is `INVALID_PARAMS`, before any network call. An
   * invoice with no transport endpoint is `UNSUPPORTED_CAPABILITY` (pay it
   * with `onchainSend({ outOfBand: true })`). Without `expirationTimestamp`
   * the transfers expire 10 minutes before the earliest invoice does, or in
   * one hour. Takes a `signal` (engine-only).
   */
  onchainSendBatch(params: Abortable<OnchainSendBatchRequestModel>) {
    return this.backend.guarded('onchainSendBatch', () =>
      this.backend.onchainSendBatch(params)
    );
  }

  // ── WalletMaintenanceApi ──────────────────────────────────────────────────

  /**
   * rgb-lib's `drainTo`: sends **every** UTXO of the wallet, colored ones
   * included, to `address`, and resolves with the txid. **It destroys every
   * RGB asset of the wallet**, so `destroyAssets: true` is required: without
   * it the call rejects with `INVALID_PARAMS` before any other check. To move
   * BTC only, use `sendBtc`. Signs, so a watch-only wallet uses
   * `beginEnd.drainToBegin` instead. Takes a `signal` (engine-only).
   */
  drainTo(params: Abortable<DrainToParams>): Promise<string> {
    return this.backend.guarded('drainTo', () => this.backend.drainTo(params));
  }
  /**
   * rgb-lib's `deleteTransfers`: deletes failed transfers, one batch or all
   * (`noAssetOnly`: only those with no asset). Resolves `true` when any was
   * deleted. Offline.
   */
  deleteTransfers(params?: {
    batchTransferIdx?: number;
    noAssetOnly?: boolean;
  }): Promise<boolean> {
    return this.backend.guarded('deleteTransfers', () =>
      this.backend.deleteTransfers(params)
    );
  }

  // ── engine-only: rgb-lib-wasm features React Native and WDK do not have ──

  /**
   * Issues a UDA (Unique Digital Asset): one token, with optional media and
   * up to 20 attachments, as bytes. Engine-only.
   */
  issueAssetUdaFromBytes(params: RgbLibWebIssueAssetUdaParams) {
    return this.backend.guarded('issueAssetUdaFromBytes', () =>
      this.backend.issueAssetUdaFromBytes(params)
    );
  }
  /** Issues a CFA (Collectible Fungible Asset), media as bytes. Engine-only. */
  issueAssetCfaFromBytes(params: RgbLibWebIssueAssetCfaParams) {
    return this.backend.guarded('issueAssetCfaFromBytes', () =>
      this.backend.issueAssetCfaFromBytes(params)
    );
  }
  /**
   * Issues a BFA (Bridged Fungible Asset) with mint rights and no units;
   * mainnet needs `allowRecklessSchemas`. Engine-only.
   */
  issueAssetBfa(params: RgbLibWebIssueAssetBfaParams) {
    return this.backend.guarded('issueAssetBfa', () =>
      this.backend.issueAssetBfa(params)
    );
  }

  /**
   * Out of band, sender side: records the receiver's ACK of a send made with
   * `outOfBand: true`. Resolves with the operation when this ACK completes
   * the batch and its TX is broadcast, else `undefined`. Engine-only.
   */
  provideOutOfBandAck(recipientId: string) {
    return this.backend.guarded('provideOutOfBandAck', () =>
      this.backend.provideOutOfBandAck(recipientId)
    );
  }
  /**
   * Out of band, receiver side: takes the consignment the sender handed
   * over (bytes or base64) for an invoice made with `outOfBand: true`,
   * validates it and accepts it. The result is `refresh()`'s. Then give the
   * sender the ACK. Engine-only.
   */
  provideOutOfBandConsignment(
    consignment: ConsignmentData,
    options?: Abortable<RgbLibWebOutOfBandConsignmentOptions>
  ) {
    return this.backend.guarded('provideOutOfBandConsignment', () =>
      this.backend.provideOutOfBandConsignment(consignment, options)
    );
  }

  /**
   * An asset's contract (without bundles) and its media, as bytes, for
   * {@link importContract} on another wallet. Engine-only.
   */
  exportContract(assetId: string) {
    return this.backend.guarded('exportContract', () =>
      this.backend.exportContract(assetId)
    );
  }
  /**
   * Makes an asset known to this wallet from its contract (bytes or base64)
   * and media, as {@link exportContract} gives them. Engine-only.
   */
  importContract(
    contract: ConsignmentData,
    options?: RgbLibWebImportContractOptions
  ) {
    return this.backend.guarded('importContract', () =>
      this.backend.importContract(contract, options)
    );
  }
  /**
   * What a PSBT (base64) spends and pays, and which inputs and outputs are
   * this wallet's, without signing or changing it. Engine-only.
   */
  inspectPsbt(psbt: string) {
    return this.backend.guarded('inspectPsbt', () =>
      this.backend.inspectPsbt(psbt)
    );
  }
  /**
   * The colored and vanilla output descriptors. **A wallet opened from a
   * mnemonic gives descriptors that hold its account private keys**: treat
   * them as the mnemonic. Engine-only.
   */
  getDescriptors() {
    return this.backend.guarded('getDescriptors', () =>
      this.backend.getDescriptors()
    );
  }
  /**
   * Links an IFA or BFA asset that has the link right to another contract.
   * Mainnet needs `allowRecklessSchemas`. Engine-only.
   */
  link(params: Abortable<RgbLibWebLinkParams>) {
    return this.backend.guarded('link', () => this.backend.link(params));
  }
  /**
   * {@link link} in two steps: the unsigned PSBT to sign elsewhere; release
   * its inputs with `failTransfers` if it is not approved. Engine-only.
   */
  linkBegin(params: Abortable<RgbLibWebLinkParams>) {
    return this.backend.guarded('linkBegin', () =>
      this.backend.linkBegin(params)
    );
  }
  /** Broadcasts a signed {@link linkBegin} PSBT. Engine-only. */
  linkEnd(params: { signedPsbt: string }) {
    return this.backend.guarded('linkEnd', () => this.backend.linkEnd(params));
  }

  listTransfers(assetId?: string) {
    return this.backend.guarded('listTransfers', () =>
      this.backend.listTransfers(assetId)
    );
  }
  listTransactions(options?: ReadOptions) {
    return this.backend.guarded('listTransactions', () =>
      this.backend.listTransactions(options)
    );
  }
  /**
   * Refreshes pending transfers; `skipSync: true` skips the sync first.
   * `assetId` and `filter` (status `WaitingCounterparty` or
   * `WaitingConfirmations`, incoming or outgoing) limit which transfers are
   * refreshed; another status is `INVALID_PARAMS`.
   */
  refresh(options?: Abortable<RefreshOptions>) {
    return this.backend.guarded('refresh', () => this.backend.refresh(options));
  }
  /** `refresh()` without the result. */
  refreshWallet(options?: RgbLibWebCallOptions) {
    return this.backend.guarded('refreshWallet', () =>
      this.backend.refreshWallet(options)
    );
  }
  /** Syncs both keychains with every revealed script. */
  syncWallet(options?: RgbLibWebCallOptions) {
    return this.backend.guarded('syncWallet', () =>
      this.backend.syncWallet(options)
    );
  }

  // ── VSS backup (ADR-0003) ─────────────────────────────────────────────────

  /**
   * Restores the wallet from its VSS backup (ADR-0003). Call it after
   * `init()` and before `unlock()` or any online operation. A wallet that
   * already has local data is refused unless `overwrite: true`.
   */
  restoreFromVss(options?: { overwrite?: boolean }): Promise<void> {
    return this.backend.guarded('restoreFromVss', () =>
      this.backend.restoreFromVss(options)
    );
  }

  /**
   * Uploads an encrypted backup to the VSS server now; resolves with the new
   * server version. VSS is on by default (see `vssUrl`): every successful
   * mutation also queues an upload, so this is for an explicit checkpoint.
   * Rejects with `INVALID_CONFIG` when VSS is off.
   */
  backupToVss(): Promise<number> {
    return this.backend.guarded('backupToVss', () =>
      this.backend.backupToVss()
    );
  }

  /**
   * What the VSS server holds for this wallet: whether a backup exists, its
   * version, the version this wallet last uploaded or restored
   * (`knownVersion`), whether an upload is due (`backupRequired`: local
   * changes, also ones a file backup took over, no server copy, or another
   * server version than `knownVersion`), and the last upload error, kept
   * across reloads. rgb-lib-wasm downloads the whole backup to answer.
   * Rejects with `INVALID_CONFIG` when VSS is off.
   */
  getVssBackupInfo(): Promise<RgbLibWebVssBackupInfo> {
    return this.backend.guarded('getVssBackupInfo', () =>
      this.backend.getVssBackupInfo()
    );
  }

  /**
   * The encrypted backup of the whole wallet state, as bytes the app stores
   * where it wants. Needs a nonempty password; works offline.
   */
  exportBackup(params: { password: string }): Promise<Uint8Array> {
    return this.backend.guarded('exportBackup', () =>
      this.backend.exportBackup(params)
    );
  }

  /**
   * Unsupported on an open wallet since `@utexo/rgb-lib-wasm` 1.0.0-beta.8:
   * after the params and the local-data check it rejects with
   * `UNSUPPORTED_CAPABILITY`. Use the static
   * {@link RgbLibWeb.restoreBackup | RgbLibWeb.restoreBackup(params, config)}
   * before `create()`, or `restoreFromVss()`.
   */
  restoreBackup(params: {
    bytes: Uint8Array;
    password: string;
    overwrite?: boolean;
  }): Promise<void> {
    return this.backend.guarded('restoreBackup', () =>
      this.backend.restoreBackup(params)
    );
  }
}
