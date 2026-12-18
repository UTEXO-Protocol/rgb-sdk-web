/**
 * The part of `@utexo/rgb-lib-wasm` (1.0.0-beta.9) this engine calls,
 * described by shape. `init()` loads the real module (`load.ts`); tests and
 * custom builds can pass their own as the `runtime` constructor argument.
 *
 * Used by: `load.ts`, `session.ts`, `config.ts` (the `runtime` option).
 * `tests/types/` checks that the real module matches.
 * Values typed `unknown` are JS objects built by serde-wasm-bindgen; u64
 * values in them arrive as `bigint`. Every call throws a JS `Error` whose
 * `code` (and `name`) is the rgb-lib variant and whose other properties are
 * the variant fields in camelCase; `message` is rgb-lib's text.
 * A `network` is a `BitcoinNetwork` name (`Regtest`, `SignetCustom`, …).
 *
 * `signal` is the optional `AbortSignal` of the long calls: when it fires,
 * the call stops its requests and rejects with `Aborted`, after the wallet
 * is restored as on any failure.
 */
export interface RgbLibWasmRuntime {
  readonly Wallet: {
    /**
     * Opens the wallet stored under `<dataDir>/<masterFingerprint>`, or
     * creates and saves one. `walletData` is a `WalletData`, `keys` a
     * `SinglesigKeys`.
     */
    create(walletData: unknown, keys: unknown): Promise<RgbLibWasmWallet>;
    /**
     * Opens the saved wallet under `<dataDir>/<masterFingerprint>` with its
     * saved settings; a null `mnemonic` opens it watch-only. Rejects with
     * `InexistentWalletManifest` when there is none. Used by
     * `RgbLibWeb.restoreBackup()` only.
     */
    load?(
      dataDir: string,
      masterFingerprint: string,
      mnemonic: string | null
    ): Promise<RgbLibWasmWallet>;
  };
  /**
   * Restores an `exportBackup()` file into `<dataDir>/<its fingerprint>`;
   * rejects with `WalletDirAlreadyExists` when that key holds a snapshot.
   * Used by `RgbLibWeb.restoreBackup()` only.
   */
  restoreBackup?(
    backupBytes: Uint8Array,
    password: string,
    dataDir: string
  ): Promise<void>;
  readonly Invoice: new (invoice: string) => RgbLibWasmInvoice;
  /** `witnessVersion` is `Taproot` or `SegWitV0`. */
  restoreKeys(
    network: string,
    mnemonic: string,
    witnessVersion: string
  ): unknown;
  /** The indexer protocol behind `indexerUrl` (`"Esplora"`), checked for `network`. */
  checkIndexerUrl(indexerUrl: string, network: string): Promise<unknown>;
  /** A `ConsignmentInspection`; `bundleFilter` is `"All"`, `"Terminals"` or `{ Witness }`. */
  inspectConsignment(consignment: Uint8Array, bundleFilter: unknown): unknown;
  /**
   * A `ConsignmentValidation` of a valid consignment; an invalid one rejects.
   * `indexerConfig` is `{ Esplora: { url } }`, `evmRpcUrls` a Map keyed by
   * BigInt chain ID, `options` the `ValidationOptions`.
   */
  validateConsignment(
    consignment: Uint8Array,
    indexerConfig: unknown,
    evmRpcUrls: Map<bigint, string>,
    minConfirmations: number | null,
    options: unknown,
    signal?: AbortSignal | null
  ): Promise<unknown>;
  /** Resolves when an `http(s)://` URL is an RGB proxy of a supported version. */
  checkProxyUrl?(proxyUrl: string, signal?: AbortSignal | null): Promise<void>;
  /** A `SpvProofFill`, with `consignment` the new bytes or `null`. */
  fillSpvProofs?(
    consignment: Uint8Array,
    indexerConfig: unknown,
    signal?: AbortSignal | null
  ): Promise<unknown>;
}

export interface RgbLibWasmInvoice {
  invoiceData(): unknown;
  free(): void;
}

type Signal = AbortSignal | null | undefined;

/** `Wallet` methods used by the engine. */
export interface RgbLibWasmWallet {
  free(): void;
  flush(): Promise<void>;
  /** The saved `WalletData` (`bitcoinNetwork`, …). */
  getWalletData(): unknown;
  /** The `SinglesigKeys` (xpubs, fingerprint, `witnessVersion`). */
  getKeys(): unknown;
  goOnline(onlineOptions: unknown, signal?: Signal): Promise<unknown>;
  /** One keychain: `{ keychain: "Colored" | { Vanilla: { lookback } }, strategy }`. */
  sync(online: unknown, options: unknown, signal?: Signal): Promise<void>;
  getAddress(): string;
  /** VSS (ADR-0003). The key is a 32-byte secret key; checked by the binding. */
  configureVssBackup(
    serverUrl: string,
    storeId: string,
    signingKey: Uint8Array
  ): void;
  /** Turns the backup store (VSS) off. */
  disableBackupStore(): void;
  /** Uploads now; the new server version, as a BigInt. */
  backupToStore(signal?: Signal): Promise<unknown>;
  /** Uploads only when the wallet changed since the last backup; else null. */
  ensureInitialBackup(signal?: Signal): Promise<unknown>;
  /** The wallet changed since the last backup (file or VSS). */
  backupInfo(): boolean;
  /** Encrypted backup of the wallet state; records the backup time. */
  backup(password: string): Uint8Array;
  /** Replaces the local state with the server copy, then flushes it. */
  restoreFromStore(signal?: Signal): Promise<void>;
  /**
   * `{ backupExists, serverVersion, backupRequired, lastBackupError }`; the
   * error is an `Error` or null.
   */
  backupStoreInfo(signal?: Signal): Promise<unknown>;
  /** Syncs first unless `skipSync`; `online` may be null when it skips. */
  getBtcBalance(online: unknown, skipSync: boolean): Promise<unknown>;
  getAssetBalance(assetId: string): unknown;
  /** The contract's `Metadata`; `AssetNotFound` for an unknown asset. */
  getAssetMetadata(assetId: string): unknown;
  listAssets(filterAssetSchemas: unknown): unknown;
  listUnspents(
    online: unknown,
    settledOnly: boolean,
    skipSync: boolean
  ): Promise<unknown>;
  listTransactions(online: unknown, skipSync: boolean): Promise<unknown>;
  /**
   * `assetFilter`: `"AnyOrNone"`, `"None"` or `{ Id }`; `scope`: `"All"`,
   * `{ Txid }` or `{ BatchTransfer }`.
   */
  listTransfers(assetFilter: unknown, scope: unknown): unknown;
  /** The checked mints received on `recipientId`, one per transfer. */
  getReceivedMint(recipientId: string): unknown;
  /**
   * The consignment of the transfer with this `idx` (`Uint8Array`), or `null`:
   * sent for a send, burn, link or mint; received and validated for a receive
   * (also a mint waiting for its lock); `null` for an inflation, a receive
   * before its consignment arrives and a failed receive.
   */
  getConsignment(transferIdx: number): unknown;
  issueAssetNia(
    ticker: string,
    name: string,
    precision: number,
    amounts: unknown
  ): unknown;
  /** `ticker` null: an IFA without a ticker (beta.9). */
  issueAssetIfa(
    ticker: string | null,
    name: string,
    precision: number,
    amounts: unknown,
    inflationAmounts: unknown,
    rejectListUrl: string | null | undefined,
    linkRight: boolean,
    linkedFromContract: string | null | undefined,
    skipContractChecks: boolean
  ): unknown;
  /**
   * `receiveAmountPolicy` is `Whatever`, `Exact` or `AtLeast`; `quota` the
   * number of transfers the invoice takes (null: one).
   */
  blindReceive(
    online: unknown,
    assetId: string | null | undefined,
    assignment: unknown,
    receiveAmountPolicy: string,
    expirationTimestamp: unknown,
    transportEndpoints: readonly string[],
    minConfirmations: number,
    encryption?: string | null,
    quota?: number | null
  ): Promise<unknown>;
  /** As `blindReceive`; `address` reuses an address (null: a new one). */
  witnessReceive(
    online: unknown,
    assetId: string | null | undefined,
    assignment: unknown,
    receiveAmountPolicy: string,
    expirationTimestamp: unknown,
    transportEndpoints: readonly string[],
    minConfirmations: number,
    encryption?: string | null,
    quota?: number | null,
    address?: string | null
  ): Promise<unknown>;
  // The one-step operations: begin (a real one, which reserves), sign with
  // the wallet keys, end, as one call. On any failure the runtime restores
  // the wallet as it was before the call (BDK keeps a broadcast TX), so a
  // failed sign or end leaves nothing reserved. The signal can stop the
  // begin; once the PSBT is signed the end runs to its result.
  //
  // The begins below take `dryRun`. Since beta.9 a dry-run begin saves and
  // reserves nothing, and its end rejects with `UnknownTransfer`: only an
  // estimate may pass true.

  /** The number of UTXOs created. */
  createUtxos(
    online: unknown,
    upTo: boolean,
    exact: boolean,
    num: number | null | undefined,
    size: number | null | undefined,
    feeRate: bigint,
    skipSync: boolean,
    signal?: Signal
  ): Promise<number>;
  /** The txid. */
  sendBtc(
    online: unknown,
    address: string,
    amount: bigint,
    feeRate: bigint,
    skipSync: boolean,
    signal?: Signal
  ): Promise<string>;
  /** An `OperationResult`. */
  send(
    online: unknown,
    recipientMap: unknown,
    donation: boolean,
    feeRate: bigint,
    minConfirmations: number,
    expirationTimestamp: unknown,
    senderTransportEndpoint: string | null | undefined,
    signal?: Signal
  ): Promise<unknown>;
  /** An `OperationResult`. */
  inflate(
    online: unknown,
    assetId: string,
    inflationAmounts: unknown,
    feeRate: bigint,
    minConfirmations: number,
    signal?: Signal
  ): Promise<unknown>;
  /** An `OperationResult`. */
  burn(
    online: unknown,
    assetId: string,
    amount: bigint,
    burnReason: string | null,
    feeRate: bigint,
    minConfirmations: number,
    signal?: Signal
  ): Promise<unknown>;
  createUtxosBegin(
    online: unknown,
    upTo: boolean,
    exact: boolean,
    num: number | null | undefined,
    size: number | null | undefined,
    feeRate: bigint,
    skipSync: boolean,
    dryRun: boolean,
    signal?: Signal
  ): Promise<string>;
  createUtxosEnd(online: unknown, signedPsbt: string): Promise<number>;
  sendBtcBegin(
    online: unknown,
    address: string,
    amount: bigint,
    feeRate: bigint,
    skipSync: boolean,
    dryRun: boolean,
    signal?: Signal
  ): Promise<string>;
  sendBtcEnd(online: unknown, signedPsbt: string): Promise<string>;
  /** A `PendingVanillaTx[]`: begun BTC operations, not ended or aborted. */
  listPendingVanillaTxs(): unknown;
  /**
   * Deletes one and releases its inputs, then flushes. A failed flush keeps
   * the abort in memory.
   */
  abortPendingVanillaTx(txid: string): Promise<void>;
  sendBegin(
    online: unknown,
    recipientMap: unknown,
    donation: boolean,
    feeRate: bigint,
    minConfirmations: number,
    expirationTimestamp: unknown,
    senderTransportEndpoint: string | null | undefined,
    lockTime: number | null | undefined,
    dryRun: boolean,
    signal?: Signal
  ): Promise<unknown>;
  sendEnd(online: unknown, signedPsbt: string): Promise<unknown>;
  /** An `InflateBeginResult`: `{ psbt, batchTransferIdx, details }`. */
  inflateBegin(
    online: unknown,
    assetId: string,
    inflationAmounts: unknown,
    feeRate: bigint,
    minConfirmations: number,
    dryRun: boolean,
    signal?: Signal
  ): Promise<unknown>;
  inflateEnd(online: unknown, signedPsbt: string): Promise<unknown>;
  burnBegin(
    online: unknown,
    assetId: string,
    amount: bigint,
    burnReason: string | null,
    feeRate: bigint,
    minConfirmations: number,
    dryRun: boolean,
    signal?: Signal
  ): Promise<unknown>;
  burnEnd(online: unknown, signedPsbt: string): Promise<unknown>;
  signPsbt(unsignedPsbt: string, signOptions?: null): string;
  refresh(
    online: unknown,
    assetId: string | null | undefined,
    filter: unknown,
    skipSync: boolean,
    signal?: Signal
  ): Promise<unknown>;
  failTransfers(
    online: unknown,
    batchTransferIdx: number | null | undefined,
    noAssetOnly: boolean,
    skipSync: boolean
  ): Promise<boolean>;
  getFeeEstimation(online: unknown, blocks: number): Promise<number>;

  // Engine-only features (`engine-only.ts`). Optional: a runtime without one
  // rejects that call with UNSUPPORTED_CAPABILITY.

  /** An `OperationResult` once the batch is acked and broadcast, else null. */
  provideOutOfBandAck?(online: unknown, recipientId: string): Promise<unknown>;
  /** A refresh result (`Map`), for the received out-of-band consignment. */
  provideOutOfBandConsignment?(
    online: unknown,
    consignment: Uint8Array,
    media: Uint8Array[],
    signal?: Signal
  ): Promise<unknown>;
  /** An `AssetUDA`. */
  issueAssetUda?(
    ticker: string,
    name: string,
    details: string | null,
    precision: number,
    media: Uint8Array | null,
    attachments: Uint8Array[]
  ): unknown;
  /** An `AssetCFA`. */
  issueAssetCfa?(
    name: string,
    details: string | null,
    precision: number,
    amounts: bigint[],
    media: Uint8Array | null
  ): unknown;
  /** An `AssetBFA`; `ticker` null: a BFA without a ticker (beta.9). */
  issueAssetBfa?(
    ticker: string | null,
    name: string,
    precision: number,
    mintRights: number,
    chainId: bigint,
    contractAddress: string,
    rejectListAddress: string | null,
    linkRight: boolean,
    linkedFromContract: string | null,
    skipContractChecks: boolean
  ): unknown;
  /** `{ contract: Uint8Array, media: Uint8Array[] }`. */
  exportContract?(assetId: string): unknown;
  /** The contract bytes, without media. */
  exportContractBytes?(assetId: string): unknown;
  importContract?(contract: Uint8Array, media: Uint8Array[]): void;
  /** A `PsbtInspection`. */
  inspectPsbt?(psbt: string): unknown;
  /** The unsigned PSBT. */
  drainToBegin?(
    online: unknown,
    address: string,
    feeRate: bigint,
    dryRun: boolean,
    signal?: Signal
  ): Promise<string>;
  /** The txid. */
  drainToEnd?(online: unknown, signedPsbt: string): Promise<string>;
  /** One-step drain (see `createUtxos`): the txid. */
  drainTo?(
    online: unknown,
    address: string,
    feeRate: bigint,
    signal?: Signal
  ): Promise<string>;
  /** Whether any transfer was deleted. */
  deleteTransfers?(
    batchTransferIdx: number | null,
    noAssetOnly: boolean
  ): boolean;
  /** A `LinkBeginResult`: `{ psbt, batchTransferIdx, details }`. */
  linkBegin?(
    online: unknown,
    assetId: string,
    linkedToContract: string,
    feeRate: bigint,
    minConfirmations: number,
    skipContractChecks: boolean,
    dryRun: boolean,
    signal?: Signal
  ): Promise<unknown>;
  /** An `OperationResult`. */
  linkEnd?(online: unknown, signedPsbt: string): Promise<unknown>;
  /** One-step link (see `createUtxos`): an `OperationResult`. */
  link?(
    online: unknown,
    assetId: string,
    linkedToContract: string,
    feeRate: bigint,
    minConfirmations: number,
    skipContractChecks: boolean,
    signal?: Signal
  ): Promise<unknown>;
  /**
   * `{ colored, vanilla }` output descriptors; a signing wallet's hold its
   * account private keys.
   */
  getDescriptors?(): unknown;
}
