/**
 * Consignments without a wallet: `RgbLibWeb.inspectConsignment()`,
 * `RgbLibWeb.validateConsignment()` and `RgbLibWeb.validateConsignmentOffchain()`.
 * None opens a wallet or needs keys. The inspection needs no network; the
 * validation resolves the witnesses through an Esplora indexer (and BFA mints
 * through EVM RPC). The WASM runtime loads once per page, as `init()` does.
 * The offchain validation is gone with rgb-lib-wasm 1.0.0-beta.8 and only
 * checks its arguments.
 *
 * Called by: `rgb-lib-web.ts`. Depends on: `runtime/load.ts`,
 * `runtime/codec.ts`, `runtime/session.ts` (network names), `config.ts`,
 * `errors.ts`.
 */
import type { Network, WalletAssignment } from '@utexo/rgb-sdk-core';
import {
  NETWORKS,
  evmRpcUrl,
  proxyEndpoint,
  resolveIndexer,
} from './config.js';
import { RgbLibWebError, toPublicError, unsupported } from './errors.js';
import {
  decodeConsignmentInspection,
  decodeConsignmentValidation,
  decodeSpvProofFill,
  type SpvProofFill,
} from './runtime/codec.js';
import { loadRgbLibWasm, normalizeWasmUrl } from './runtime/load.js';
import { WASM_NETWORKS } from './runtime/session.js';
import type { RgbLibWasmRuntime } from './runtime/types.js';

// ── public types ────────────────────────────────────────────────────────────

/** Where to load the WASM runtime from, as in the wallet config. */
export type RgbLibWebRuntimeOptions =
  | {
      /** Where to load `rgb_lib_wasm_bindings_bg.wasm` from; default next to the module. */
      wasmUrl?: string | URL;
      runtime?: never;
    }
  | {
      /** An already loaded `@utexo/rgb-lib-wasm` (or a custom build). */
      runtime: RgbLibWasmRuntime;
      wasmUrl?: never;
    };

/**
 * The consignment bytes, or the base64 string `getConsignment()` returns.
 */
export type ConsignmentData = Uint8Array | string;

/**
 * Which bundles to inspect: all of them, the ones holding a terminal
 * operation (one nothing in the consignment builds on, such as the last
 * transfer), or the one of a witness transaction.
 */
export type ConsignmentBundleFilter = 'all' | 'terminals' | { witness: string };

export interface InspectConsignmentOptions {
  /** Default `'terminals'`: what the consignment proves, without its history. */
  bundleFilter?: ConsignmentBundleFilter;
}

export interface ValidateConsignmentOffchainParams {
  /**
   * The witness transaction of the transfer. rgb-lib resolves it from the
   * consignment first; the result does not check that the consignment
   * proves it.
   */
  txid: string;
  /** The network the consignment is for. */
  network: Network;
}

export interface ValidateConsignmentParams {
  /** The network the consignment is for. */
  network: Network;
  /**
   * Esplora server that resolves the witnesses. Default: the network's
   * Esplora server, as for the wallet. Required (INVALID_CONFIG without it)
   * on regtest and signet_custom, and on signet and mainnet, whose defaults
   * are Electrum servers the browser cannot use.
   */
  indexerUrl?: string;
  /**
   * EVM JSON-RPC endpoints, keyed by EVM chain ID (decimal), for the mints of
   * a BFA consignment.
   */
  evmRpcUrls?: Readonly<Record<string, string>>;
  /**
   * With a value, a witness mined fewer than `minConfirmations` blocks deep
   * (or not mined) gives an `unsafeHistory` warning and `safeHeight` is set.
   * Default: no such check. An integer from 0 to 255.
   */
  minConfirmations?: number;
  /**
   * The witness transaction of the transfer when it may not be broadcast
   * yet: it is taken from the consignment, without a chain check
   * (`fromConsignment: true`).
   */
  txid?: string;
  /** The asset the consignment must be for; another is `asset_mismatch`. */
  expectedAssetId?: string;
  /** Inspect the validated consignment too; the result has `inspection`. */
  inspect?: ConsignmentBundleFilter;
  /** Stops the call: it rejects with `ABORTED`. */
  signal?: AbortSignal;
}

/** How a witness of a validated consignment stands on chain. */
export type ConsignmentWitnessStatus =
  | {
      type: 'mined';
      height: number;
      /** Unix seconds. */
      timestamp: number;
      /** Hash of the block the SPV proof proves the witness in, when known. */
      blockHash?: string;
    }
  /** Not mined (in the mempool, or the `txid` taken from the consignment). */
  | { type: 'tentative' }
  | { type: 'ignored' }
  | { type: 'archived' };

export interface ConsignmentValidatedWitness {
  txid: string;
  status: ConsignmentWitnessStatus;
  /** The `txid` witness, taken from the consignment without a chain check. */
  fromConsignment: boolean;
}

export type ConsignmentValidationWarning =
  /** Witnesses unmined or mined above `safeHeight`. */
  | { type: 'unsafeHistory'; txids: string[] }
  | { type: 'invalidSpvProof'; bundleId: string; txid: string }
  | { type: 'other'; details: string };

/** rgb-lib's `ConsignmentValidation`: the consignment is valid. */
export interface ValidatedConsignment {
  valid: true;
  consignmentId: string;
  /** `false` for a contract consignment. */
  isTransfer: boolean;
  assetId: string;
  assetSchema: 'Nia' | 'Uda' | 'Cfa' | 'Ifa' | 'Bfa';
  /** With `minConfirmations`: the highest block a witness is safe in. */
  safeHeight?: number;
  /** The witness transactions, by txid. */
  witnesses: ConsignmentValidatedWitness[];
  warnings: ConsignmentValidationWarning[];
  /** With `inspect`: the inspection of the validated consignment. */
  inspection?: ConsignmentInspection;
}

/**
 * The consignment is not valid, or not the one asked for:
 * - `invalid`: it breaks an RGB rule or a witness does not resolve as it
 *   claims (rgb-lib `ConsignmentValidationFailed`);
 * - `rejected`: an allocation it reveals is on the asset's reject list
 *   (`ConsignmentRejected`);
 * - `mint_unconfirmed`: a BFA mint has no final lock on its EVM chain
 *   (`MintLockNotFound`);
 * - `asset_mismatch`: it is for another asset than `expectedAssetId`
 *   (`AssetIdMismatch`);
 * - `txid_not_found`: it has no witness `txid` (`OffchainTxidNotFound`).
 */
export interface ConsignmentValidationFailure {
  valid: false;
  error:
    | 'invalid'
    | 'rejected'
    | 'mint_unconfirmed'
    | 'asset_mismatch'
    | 'txid_not_found';
  details: string;
}

export type ConsignmentValidationResult =
  ValidatedConsignment | ConsignmentValidationFailure;

/** A contract on an EVM chain; `chainId` is an exact decimal string. */
export interface ConsignmentEvmContract {
  chainId: string;
  address: string;
}

export type ConsignmentBridgeLocation = {
  type: 'Evm';
  contract: ConsignmentEvmContract;
};

export type ConsignmentRejectList =
  | { type: 'Url'; url: string }
  | { type: 'Evm'; contract: ConsignmentEvmContract };

/** The output an input spends: `<opid>/<assignment type>/<index>`. */
export interface ConsignmentOpout {
  opid: string;
  assignmentType: 'Asset' | 'InflationRight' | 'LinkRight' | 'MintRight';
  index: number;
}

export interface ConsignmentInput {
  opout: ConsignmentOpout;
  /** The transaction input spending it, when known. */
  vin?: number;
  /** The state it spends, when the consignment history has it. */
  assignment?: WalletAssignment;
}

export interface ConsignmentOutput {
  /** With `vout` and `blinding`, only when the seal is revealed. */
  txid?: string;
  vout?: number;
  /** Tells apart allocations on the same output; exact decimal string. */
  blinding?: string;
  assignment: WalletAssignment;
  /** The output goes to a concealed (blinded) seal. */
  isConcealed: boolean;
  /** The blinded receive it goes to, for a concealed seal. */
  recipientId?: string;
  /** Part of a terminal operation: what the consignment proves. */
  isTerminal?: boolean;
}

/** The global state and metadata entries that hold an RGB amount. */
export type ConsignmentAmountTag =
  'IssuedSupply' | 'BurnedAsset' | 'BurnedInflation' | 'AllowedInflation';

/**
 * A global state or metadata entry. An RGB amount (`ConsignmentAmountTag`)
 * is a `bigint` in base units, as everywhere in contract v2; a burn reason
 * (32 hex bytes), a contract ID and an EVM block number (`BeforeBlock`, an
 * exact decimal string like `ReceivedMint.beforeBlock`) are strings.
 */
export type ConsignmentTaggedValue<T extends string> =
  T extends ConsignmentAmountTag
    ? { type: T; value: bigint }
    : { type: T; value: string };

export interface ConsignmentTransition {
  type:
    | 'Inflate'
    | 'Transfer'
    | 'Burn'
    | 'Link'
    | 'Mint'
    | 'TransferInflation'
    | 'TransferLink'
    | 'Propagate';
  opid: string;
  inputs: ConsignmentInput[];
  outputs: ConsignmentOutput[];
  /** `BurnReason` is 32 hex bytes, `LinkedToContract` a contract ID. */
  globals: ConsignmentTaggedValue<
    | 'IssuedSupply'
    | 'BurnedAsset'
    | 'BurnedInflation'
    | 'BurnReason'
    | 'LinkedToContract'
  >[];
  metadata: ConsignmentTaggedValue<'AllowedInflation' | 'BeforeBlock'>[];
}

export interface ConsignmentOperation {
  assetId: string;
  /** Transitions the witness commits; more than `transitions` when some are concealed. */
  committedTransitionCount: number;
  committedInputCount: number;
  transitions: ConsignmentTransition[];
}

export interface ConsignmentWitness {
  txid: string;
  closeMethod: 'OpretFirst' | 'TapretFirst';
  commitmentHex: string;
  operations: ConsignmentOperation[];
}

export interface ConsignmentGenesis {
  /** As in RGB invoices: `bc`, `tb`, `bcrt`… */
  chainNet: string;
  /** Unix seconds. */
  timestamp: number;
  issuer: string;
  name: string;
  ticker?: string;
  details?: string;
  precision: number;
  /** Supply of the genesis itself (not BFA), in base units. */
  issuedSupply?: bigint;
  /** IFA only, in base units. */
  maxSupply?: bigint;
  linkedFromContract?: string;
  /** BFA only. */
  bridgeLocation?: ConsignmentBridgeLocation;
  rejectList?: ConsignmentRejectList;
  media: { digest: string; mime: string }[];
  outputs: ConsignmentOutput[];
}

/** rgb-lib's `ConsignmentInspection`. */
export interface ConsignmentInspection {
  consignmentId: string;
  version: number;
  /** `false` for a contract consignment. */
  isTransfer: boolean;
  assetId: string;
  assetSchema: 'Nia' | 'Uda' | 'Cfa' | 'Ifa' | 'Bfa';
  genesis: ConsignmentGenesis;
  /** The inspected witness transactions, in consignment order. */
  witnesses: ConsignmentWitness[];
}

/**
 * The result type of the unsupported `validateConsignmentOffchain()`; see
 * {@link ConsignmentValidationResult} for `validateConsignment()`.
 * rgb-lib's `ValidateConsignmentResult`. `error` is `invalid` (the
 * consignment breaks a rule), `resolver` (a witness is missing or wrong),
 * `external_anchors` (it holds a BFA mint, checked only online) or
 * `unexpected`.
 */
export type ConsignmentValidation =
  | { valid: true; warnings: string[] }
  | {
      valid: false;
      error: 'invalid' | 'resolver' | 'external_anchors' | 'unexpected';
      details: string;
    };

// ── operations ──────────────────────────────────────────────────────────────

function fail(message: string, operation: string): never {
  throw new RgbLibWebError('INVALID_PARAMS', message, operation);
}

const TXID = /^[0-9a-fA-F]{64}$/;
const BASE64 =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/** An owned copy of the bytes: the caller's buffer may change meanwhile. */
export function consignmentBytes(
  input: unknown,
  operation: string
): Uint8Array {
  let bytes: Uint8Array;
  if (input instanceof Uint8Array) {
    bytes = new Uint8Array(input);
  } else if (typeof input === 'string') {
    if (!BASE64.test(input))
      fail('consignment must be bytes or a base64 string', operation);
    const binary = atob(input);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  } else {
    return fail('consignment must be bytes or a base64 string', operation);
  }
  if (bytes.length === 0) fail('consignment is empty', operation);
  return bytes;
}

function wasmBundleFilter(filter: unknown, operation: string): unknown {
  if (filter === undefined || filter === 'terminals') return 'Terminals';
  if (filter === 'all') return 'All';
  if (
    filter !== null &&
    typeof filter === 'object' &&
    Object.keys(filter).length === 1 &&
    typeof (filter as { witness?: unknown }).witness === 'string'
  ) {
    const txid = (filter as { witness: string }).witness;
    if (!TXID.test(txid))
      fail('bundleFilter.witness must be a txid', operation);
    return { Witness: txid.toLowerCase() };
  }
  return fail(
    "bundleFilter must be 'all', 'terminals' or { witness: txid }",
    operation
  );
}

function runtimeSource(options: unknown, operation: string) {
  if (options === undefined) return {};
  if (options === null || typeof options !== 'object')
    fail('options must be an object', operation);
  const { runtime, wasmUrl } = options as {
    runtime?: unknown;
    wasmUrl?: unknown;
  };
  if (runtime !== undefined && wasmUrl !== undefined)
    fail('pass runtime or wasmUrl, not both', operation);
  if (
    runtime !== undefined &&
    (runtime === null || typeof runtime !== 'object')
  )
    fail('runtime must be the @utexo/rgb-lib-wasm module', operation);
  if (
    wasmUrl !== undefined &&
    !(
      (typeof wasmUrl === 'string' && wasmUrl.length > 0) ||
      (typeof URL === 'function' && wasmUrl instanceof URL)
    )
  )
    fail('wasmUrl must be a non-empty string or a URL', operation);
  return {
    runtime: runtime as RgbLibWasmRuntime | undefined,
    wasmUrl:
      wasmUrl === undefined
        ? undefined
        : normalizeWasmUrl(wasmUrl as string | URL),
  };
}

async function load(
  source: ReturnType<typeof runtimeSource>,
  operation: string
): Promise<RgbLibWasmRuntime> {
  return source.runtime ?? loadRgbLibWasm(source.wasmUrl, operation);
}

/** `RgbLibWeb.inspectConsignment()`. */
export async function inspectConsignment(
  consignment: ConsignmentData,
  options?: InspectConsignmentOptions & RgbLibWebRuntimeOptions
): Promise<ConsignmentInspection> {
  const operation = 'inspectConsignment';
  try {
    const bytes = consignmentBytes(consignment, operation);
    const filter = wasmBundleFilter(options?.bundleFilter, operation);
    const runtime = await load(runtimeSource(options, operation), operation);
    return decodeConsignmentInspection(
      runtime.inspectConsignment(bytes, filter)
    );
  } catch (error) {
    throw toPublicError(error, operation);
  }
}

/** By shape: a signal from another realm is not instanceof here. */
function signalOf(value: unknown, operation: string) {
  if (value === undefined) return null;
  const v = value as { aborted?: unknown; addEventListener?: unknown } | null;
  if (
    v === null ||
    typeof v !== 'object' ||
    typeof v.aborted !== 'boolean' ||
    typeof v.addEventListener !== 'function'
  )
    fail('signal must be an AbortSignal', operation);
  return value as AbortSignal;
}

/** rgb-lib errors that say the consignment is not valid (or not the one asked for). */
const VERDICTS: Record<string, ConsignmentValidationFailure['error']> = {
  ConsignmentValidationFailed: 'invalid',
  ConsignmentRejected: 'rejected',
  MintLockNotFound: 'mint_unconfirmed',
  AssetIdMismatch: 'asset_mismatch',
  OffchainTxidNotFound: 'txid_not_found',
};

function verdict(error: unknown): ConsignmentValidationFailure | undefined {
  if (!(error instanceof Error)) return undefined;
  const code = (error as { code?: unknown }).code;
  if (typeof code !== 'string' || !Object.hasOwn(VERDICTS, code))
    return undefined;
  const details = (error as { details?: unknown }).details;
  return {
    valid: false,
    error: VERDICTS[code]!,
    details: typeof details === 'string' ? details : error.message,
  };
}

/**
 * `RgbLibWeb.validateConsignment()`: rgb-lib-wasm's `validateConsignment()`
 * with the witnesses resolved through Esplora. A valid consignment resolves
 * with `valid: true`; one that is not valid (or not the asset or witness
 * asked for) resolves with `valid: false`. Bad arguments, bytes that are no
 * consignment, an indexer that does not answer (InvalidIndexer:
 * INVALID_PARAMS), and network or EVM failures reject.
 */
export async function validateConsignment(
  consignment: ConsignmentData,
  params: ValidateConsignmentParams & RgbLibWebRuntimeOptions
): Promise<ConsignmentValidationResult> {
  const operation = 'validateConsignment';
  try {
    const bytes = consignmentBytes(consignment, operation);
    if (params === null || typeof params !== 'object')
      fail('params must be an object with network', operation);
    const {
      network,
      indexerUrl,
      evmRpcUrls,
      minConfirmations,
      txid,
      expectedAssetId,
      inspect,
    } = params;
    if (typeof network !== 'string' || !NETWORKS.includes(network))
      fail('Unsupported network', operation);
    if (indexerUrl !== undefined && typeof indexerUrl !== 'string')
      fail('indexerUrl must be a string', operation);
    // A local stand has no default here: core's regtest URL is a guess.
    if (indexerUrl === undefined && network === 'regtest')
      throw new RgbLibWebError(
        'INVALID_CONFIG',
        'An Esplora indexer is required on regtest',
        operation
      );
    const indexer = resolveIndexer({ indexerUrl }, network, operation);
    const evm = new Map<bigint, string>();
    if (evmRpcUrls !== undefined) {
      if (
        evmRpcUrls === null ||
        typeof evmRpcUrls !== 'object' ||
        Object.prototype.toString.call(evmRpcUrls) !== '[object Object]'
      )
        fail('evmRpcUrls must map EVM chain IDs to URLs', operation);
      for (const [chainId, endpoint] of Object.entries(evmRpcUrls)) {
        const checked = evmRpcUrl(chainId, endpoint);
        evm.set(BigInt(chainId), checked);
      }
    }
    if (
      minConfirmations !== undefined &&
      (!Number.isInteger(minConfirmations) ||
        minConfirmations < 0 ||
        minConfirmations > 255)
    )
      fail('minConfirmations must be an integer from 0 to 255', operation);
    if (txid !== undefined && (typeof txid !== 'string' || !TXID.test(txid)))
      fail('txid must be 64 hex characters', operation);
    if (
      expectedAssetId !== undefined &&
      (typeof expectedAssetId !== 'string' || expectedAssetId.length === 0)
    )
      fail('expectedAssetId must be a non-empty string', operation);
    const filter =
      inspect === undefined ? null : wasmBundleFilter(inspect, operation);
    const signal = signalOf(params.signal, operation);
    const runtime = await load(runtimeSource(params, operation), operation);
    if (signal?.aborted)
      throw new RgbLibWebError('ABORTED', 'Aborted', operation);
    let value: unknown;
    try {
      value = await runtime.validateConsignment(
        bytes,
        { Esplora: { url: indexer.url } },
        evm,
        minConfirmations ?? null,
        {
          bitcoinNetwork: WASM_NETWORKS[network],
          offchainTxid: txid?.toLowerCase() ?? null,
          expectedAssetId: expectedAssetId ?? null,
          inspect: filter,
        },
        signal
      );
    } catch (error) {
      const failure = verdict(error);
      if (failure) return failure;
      throw error;
    }
    return decodeConsignmentValidation(value);
  } catch (error) {
    throw toPublicError(error, operation);
  }
}

/**
 * `RgbLibWeb.validateConsignmentOffchain()`. rgb-lib-wasm 1.0.0-beta.8 removed
 * the offchain validator. After the arguments are checked, this rejects with
 * UNSUPPORTED_CAPABILITY; `validateConsignment()` validates through an
 * indexer instead.
 */
export async function validateConsignmentOffchain(
  consignment: ConsignmentData,
  params: ValidateConsignmentOffchainParams & RgbLibWebRuntimeOptions
): Promise<ConsignmentValidation> {
  const operation = 'validateConsignmentOffchain';
  try {
    consignmentBytes(consignment, operation);
    if (params === null || typeof params !== 'object')
      fail('params must be { txid, network }', operation);
    const { txid, network } = params;
    if (typeof txid !== 'string' || !TXID.test(txid))
      fail('txid must be 64 hex characters', operation);
    if (typeof network !== 'string' || !NETWORKS.includes(network))
      fail('Unsupported network', operation);
    runtimeSource(params, operation);
    throw unsupported(
      operation,
      'rgb-lib-wasm 1.0.0-beta.8 has no offchain validator; use validateConsignment(), which validates through an indexer (pass txid for an unbroadcast witness)'
    );
  } catch (error) {
    throw toPublicError(error, operation);
  }
}

// ── engine-only, no wallet ──────────────────────────────────────────────────

export type { SpvProofFill };

/** A runtime function a custom runtime may lack: UNSUPPORTED_CAPABILITY. */
function runtimeFunction<K extends 'checkProxyUrl' | 'fillSpvProofs'>(
  runtime: RgbLibWasmRuntime,
  name: K,
  operation: string
): NonNullable<RgbLibWasmRuntime[K]> {
  const fn = runtime[name];
  if (typeof fn !== 'function')
    throw unsupported(operation, `this runtime has no ${name}()`);
  return fn.bind(runtime) as NonNullable<RgbLibWasmRuntime[K]>;
}

/** Options of `RgbLibWeb.checkProxyUrl()`. */
export interface CheckProxyUrlOptions {
  /** Stops the call: it rejects with `ABORTED`. */
  signal?: AbortSignal;
}

/**
 * `RgbLibWeb.checkProxyUrl()`: resolves when the URL is an RGB proxy of the
 * protocol version rgb-lib supports. Takes the forms `proxyEndpoint` takes
 * (`rpc(s)://` or `http(s)://`).
 */
export async function checkProxyUrl(
  proxyUrl: string,
  options?: CheckProxyUrlOptions & RgbLibWebRuntimeOptions
): Promise<void> {
  const operation = 'checkProxyUrl';
  try {
    if (typeof proxyUrl !== 'string')
      fail('proxyUrl must be a string', operation);
    // The proxy client takes the HTTP form; the wallet config the rpc form.
    const http = proxyEndpoint(proxyUrl)
      .replace(/^rpcs:/, 'https:')
      .replace(/^rpc:/, 'http:');
    const signal = signalOf(options?.signal, operation);
    const runtime = await load(runtimeSource(options, operation), operation);
    const check = runtimeFunction(runtime, 'checkProxyUrl', operation);
    if (signal?.aborted)
      throw new RgbLibWebError('ABORTED', 'Aborted', operation);
    await check(http, signal);
  } catch (error) {
    throw toPublicError(error, operation);
  }
}

export interface FillSpvProofsParams {
  /** The network of the consignment, for the default indexer. */
  network: Network;
  /**
   * Esplora server that gives the proofs. Default: the network's, as for
   * `validateConsignment` (required where that one requires it).
   */
  indexerUrl?: string;
  /** Stops the call: it rejects with `ABORTED`. */
  signal?: AbortSignal;
}

/**
 * `RgbLibWeb.fillSpvProofs()`: adds the SPV proofs a transfer consignment's
 * witnesses miss, from an Esplora indexer. Existing proofs are kept; a
 * witness the indexer gives no proof for is listed in `withoutProof`.
 */
export async function fillSpvProofs(
  consignment: ConsignmentData,
  params: FillSpvProofsParams & RgbLibWebRuntimeOptions
): Promise<SpvProofFill> {
  const operation = 'fillSpvProofs';
  try {
    const bytes = consignmentBytes(consignment, operation);
    if (params === null || typeof params !== 'object')
      fail('params must be an object with network', operation);
    const { network, indexerUrl } = params;
    if (typeof network !== 'string' || !NETWORKS.includes(network))
      fail('Unsupported network', operation);
    if (indexerUrl !== undefined && typeof indexerUrl !== 'string')
      fail('indexerUrl must be a string', operation);
    if (indexerUrl === undefined && network === 'regtest')
      throw new RgbLibWebError(
        'INVALID_CONFIG',
        'An Esplora indexer is required on regtest',
        operation
      );
    const indexer = resolveIndexer({ indexerUrl }, network, operation);
    const signal = signalOf(params.signal, operation);
    const runtime = await load(runtimeSource(params, operation), operation);
    const fill = runtimeFunction(runtime, 'fillSpvProofs', operation);
    if (signal?.aborted)
      throw new RgbLibWebError('ABORTED', 'Aborted', operation);
    return decodeSpvProofFill(
      await fill(bytes, { Esplora: { url: indexer.url } }, signal)
    );
  } catch (error) {
    throw toPublicError(error, operation);
  }
}
