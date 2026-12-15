/**
 * Consignments without a wallet: `RgbLibWeb.inspectConsignment()` and
 * `RgbLibWeb.validateConsignmentOffchain()`. Neither opens a wallet, needs
 * keys or touches the network. The inspection loads the WASM runtime once per
 * page, as `init()` does; the offchain validation is gone with rgb-lib-wasm
 * 1.0.0-beta.8 and only checks its arguments.
 *
 * Called by: `rgb-lib-web.ts`. Depends on: `runtime/load.ts`,
 * `runtime/codec.ts`, `runtime/session.ts` (network names), `errors.ts`.
 */
import type { Network, WalletAssignment } from '@utexo/rgb-sdk-core';
import { NETWORKS } from './config.js';
import { RgbLibWebError, toPublicError, unsupported } from './errors.js';
import { decodeConsignmentInspection } from './runtime/codec.js';
import { loadRgbLibWasm, normalizeWasmUrl } from './runtime/load.js';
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

/** A global state or metadata entry; amounts are exact decimal strings. */
export interface ConsignmentTaggedValue<T extends string> {
  type: T;
  value: string;
}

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
  /** Supply of the genesis itself (not BFA); exact decimal string. */
  issuedSupply?: string;
  /** IFA only; exact decimal string. */
  maxSupply?: string;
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
  assetSchema: 'Nia' | 'Ifa' | 'Bfa';
  genesis: ConsignmentGenesis;
  /** The inspected witness transactions, in consignment order. */
  witnesses: ConsignmentWitness[];
}

/**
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
function consignmentBytes(input: unknown, operation: string): Uint8Array {
  let bytes: Uint8Array;
  if (input instanceof Uint8Array) {
    bytes = input.slice();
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

/**
 * `RgbLibWeb.validateConsignmentOffchain()`. rgb-lib-wasm 1.0.0-beta.8 removed
 * the offchain validator: its `validateConsignment()` resolves the witnesses
 * through an indexer. After the arguments are checked, this rejects with
 * UNSUPPORTED_CAPABILITY.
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
      'rgb-lib-wasm 1.0.0-beta.8 has no offchain validator; it validates through an indexer'
    );
  } catch (error) {
    throw toPublicError(error, operation);
  }
}
