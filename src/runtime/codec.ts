/**
 * Decoding of rgb-lib-wasm 1.0.0-beta.9 results (ADR-0002, "Rules for
 * codec.ts"). Pure functions, in two stages:
 *
 * - `decode*`: raw `unknown` → an internal value with exact numbers (u64 and
 *   i64 stay BigInt). Checks containers, types, Rust ranges and enum
 *   variants; fails with INVALID_NATIVE_RESPONSE.
 * - `public*`: an internal value → the core type. RGB amounts stay `bigint`
 *   (core contract v2); sats, timestamps and other counts become `number`,
 *   with AMOUNT_OVERFLOW if one does not fit (sats always do).
 *
 * `FIELDS` classifies every field of every runtime struct. The decoders read
 * only the fields it marks `mapped` or `internal`; other keys are ignored,
 * so an additive runtime release keeps working. Tests use `unknownFields()`
 * to fail on a field the table does not know.
 *
 * `operations.ts` calls both stages on every Wallet result, inside the
 * queued task. `encodeAssignment` is the one encoder: it turns a decoded
 * invoice assignment back into a WASM argument.
 *
 * Called by: `operations.ts` and `session.ts`. Depends on: the generated
 * error table (`rgb-lib-messages.generated.ts`), `errors.ts`.
 */
import { AssetSchema } from '@utexo/rgb-sdk-core';
import type {
  AssetBfa,
  AssetIfa,
  AssetMetadata,
  AssetNIA,
  AssetUDA,
  AssetCFA,
  BitcoinNetwork,
  PendingVanillaTx,
  ReceivedMint,
  RefreshTransfersResult,
  Transaction,
  TransactionType,
  TransferStatus,
  WalletAssignment,
  WalletInvoiceData,
  WalletListAssets,
  WalletTransfer,
  WalletUnspent,
  VssBackupInfo,
} from '@utexo/rgb-sdk-core';
import type {
  ConsignmentAmountTag,
  ConsignmentBridgeLocation,
  ConsignmentEvmContract,
  ConsignmentGenesis,
  ConsignmentInput,
  ConsignmentInspection,
  ConsignmentOutput,
  ConsignmentRejectList,
  ConsignmentTaggedValue,
  ConsignmentTransition,
  ConsignmentValidationWarning,
  ConsignmentWitness,
  ConsignmentWitnessStatus,
  ValidatedConsignment,
} from '../consignment.js';
import { RgbLibWebError } from '../errors.js';
import { RGB_LIB_ERROR_VARIANTS } from './rgb-lib-messages.generated.js';

// ── field tables ────────────────────────────────────────────────────────────

/**
 * - `mapped`: becomes a public field;
 * - `internal`: decoded and used by the adapter, not public;
 * - a string: dropped, and why. Dropped fields are not read.
 */
export type FieldUse = 'mapped' | 'internal' | string;

export interface StructTable {
  /** Where the Rust type is defined, at the pinned commit. */
  readonly rust: string;
  readonly fields: Readonly<Record<string, FieldUse>>;
  /**
   * Fields that hold another struct (or a list, Option or Map of it), by its
   * name in FIELDS.
   */
  readonly nested?: Readonly<Record<string, string>>;
  /**
   * Fields that hold a string-keyed object of another struct (a Rust
   * `BTreeMap<String, _>` built as a plain object), by its name in FIELDS.
   */
  readonly maps?: Readonly<Record<string, string>>;
}

const NOT_IN_CORE = 'core has no field for it';
/** `rejectList`: its `Url` variant becomes `rejectListUrl`; an EVM reject list has no core field. */
const REJECT_LIST = 'mapped';

export const FIELDS = {
  Balance: {
    rust: 'src/wallet/offline.rs Balance',
    fields: { settled: 'mapped', future: 'mapped', spendable: 'mapped' },
  },
  BtcBalance: {
    rust: 'src/wallet/offline.rs BtcBalance',
    fields: { vanilla: 'mapped', colored: 'mapped' },
    nested: { vanilla: 'Balance', colored: 'Balance' },
  },
  Outpoint: {
    rust: 'src/wallet/offline.rs Outpoint',
    fields: { txid: 'mapped', vout: 'mapped' },
  },
  Utxo: {
    rust: 'src/wallet/offline.rs Utxo',
    fields: {
      outpoint: 'mapped',
      btcAmount: 'mapped',
      colorable: 'mapped',
      exists: 'mapped',
      derivationIndex: NOT_IN_CORE,
    },
    nested: { outpoint: 'Outpoint' },
  },
  RgbAllocation: {
    rust: 'src/wallet/offline.rs RgbAllocation',
    fields: { assetId: 'mapped', assignment: 'mapped', settled: 'mapped' },
  },
  Unspent: {
    rust: 'src/wallet/offline.rs Unspent',
    fields: {
      utxo: 'mapped',
      rgbAllocations: 'mapped',
      pendingBlinded: 'mapped',
    },
    nested: { utxo: 'Utxo', rgbAllocations: 'RgbAllocation' },
  },
  BlockTime: {
    rust: 'src/wallet/offline.rs BlockTime',
    fields: { height: 'mapped', timestamp: 'mapped' },
  },
  Transaction: {
    rust: 'src/wallet/offline.rs Transaction',
    fields: {
      transactionType: 'mapped',
      txid: 'mapped',
      received: 'mapped',
      sent: 'mapped',
      fee: 'mapped',
      confirmationTime: 'mapped',
    },
    nested: { confirmationTime: 'BlockTime' },
  },
  PendingVanillaTx: {
    rust: 'src/wallet/offline.rs PendingVanillaTx',
    fields: { txid: 'mapped', type: 'mapped' },
  },
  Media: {
    rust: 'src/wallet/offline.rs Media',
    fields: { filePath: 'mapped', digest: 'mapped', mime: 'mapped' },
  },
  AssetNIA: {
    rust: 'src/wallet/offline.rs AssetNIA',
    fields: {
      assetId: 'mapped',
      ticker: 'mapped',
      name: 'mapped',
      details: 'mapped',
      precision: 'mapped',
      issuedSupply: 'mapped',
      timestamp: 'mapped',
      addedAt: 'mapped',
      balance: 'mapped',
      media: 'mapped',
    },
    nested: { balance: 'Balance', media: 'Media' },
  },
  AssetUDA: {
    rust: 'src/wallet/offline.rs AssetUDA',
    fields: {
      assetId: 'mapped',
      ticker: 'mapped',
      name: 'mapped',
      details: 'mapped',
      precision: 'mapped',
      timestamp: 'mapped',
      addedAt: 'mapped',
      balance: 'mapped',
      media: 'mapped',
      token: 'mapped',
    },
    nested: { balance: 'Balance', media: 'Media', token: 'TokenLight' },
  },
  TokenLight: {
    rust: 'src/wallet/offline.rs TokenLight',
    fields: {
      index: 'mapped',
      ticker: 'mapped',
      name: 'mapped',
      details: 'mapped',
      embeddedMedia: 'mapped',
      media: 'mapped',
      attachments: 'mapped',
      reserves: 'mapped',
    },
    nested: { media: 'Media' },
    maps: { attachments: 'Media' },
  },
  AssetCFA: {
    rust: 'src/wallet/offline.rs AssetCFA',
    fields: {
      assetId: 'mapped',
      name: 'mapped',
      details: 'mapped',
      precision: 'mapped',
      issuedSupply: 'mapped',
      timestamp: 'mapped',
      addedAt: 'mapped',
      balance: 'mapped',
      media: 'mapped',
    },
    nested: { balance: 'Balance', media: 'Media' },
  },
  AssetIFA: {
    rust: 'src/wallet/offline.rs AssetIFA',
    fields: {
      assetId: 'mapped',
      ticker: 'mapped',
      name: 'mapped',
      details: 'mapped',
      precision: 'mapped',
      initialSupply: 'mapped',
      maxSupply: 'mapped',
      knownCirculatingSupply: 'mapped',
      timestamp: 'mapped',
      addedAt: 'mapped',
      balance: 'mapped',
      media: 'mapped',
      rejectList: REJECT_LIST,
    },
    nested: { balance: 'Balance', media: 'Media' },
  },
  AssetBFA: {
    rust: 'src/wallet/offline.rs AssetBFA',
    fields: {
      assetId: 'mapped',
      ticker: 'mapped',
      name: 'mapped',
      details: 'mapped',
      precision: 'mapped',
      knownCirculatingSupply: 'mapped',
      timestamp: 'mapped',
      addedAt: 'mapped',
      balance: 'mapped',
      media: 'mapped',
      bridgeLocation: NOT_IN_CORE,
      rejectList: REJECT_LIST,
    },
    nested: { balance: 'Balance', media: 'Media' },
  },
  Metadata: {
    rust: 'src/wallet/offline.rs Metadata',
    fields: {
      assetSchema: 'mapped',
      initialSupply: 'mapped',
      maxSupply: 'mapped',
      knownCirculatingSupply: 'mapped',
      timestamp: 'mapped',
      name: 'mapped',
      precision: 'mapped',
      ticker: 'mapped',
      details: 'mapped',
      token:
        'core AssetMetadata has no token field; listAssets() returns a UDA token',
      bridgeLocation: NOT_IN_CORE,
      rejectList: REJECT_LIST,
      linkedFromContract: 'mapped',
      linkedToContract: 'mapped',
    },
  },
  Assets: {
    rust: 'src/wallet/offline.rs Assets',
    fields: {
      nia: 'mapped',
      uda: 'mapped',
      cfa: 'mapped',
      ifa: 'mapped',
      bfa: 'mapped',
    },
    nested: {
      nia: 'AssetNIA',
      uda: 'AssetUDA',
      cfa: 'AssetCFA',
      ifa: 'AssetIFA',
      bfa: 'AssetBFA',
    },
  },
  TransferTransportEndpoint: {
    rust: 'src/wallet/offline.rs TransferTransportEndpoint',
    fields: { endpoint: 'mapped', transportType: 'mapped', used: 'mapped' },
  },
  Transfer: {
    rust: 'src/wallet/offline.rs Transfer',
    fields: {
      idx: 'mapped',
      batchTransferIdx: 'mapped',
      createdAt: 'mapped',
      updatedAt: 'mapped',
      status: 'mapped',
      requestedAssignment: 'mapped',
      receiveAmountPolicy: NOT_IN_CORE,
      assignments: 'mapped',
      kind: 'mapped',
      txid: 'mapped',
      recipientId: 'mapped',
      receiveUtxo: 'mapped',
      changeUtxos: 'mapped',
      expirationTimestamp: 'mapped',
      transportEndpoints: 'mapped',
      senderTransportEndpoint: NOT_IN_CORE,
      invoiceString: 'mapped',
      psbt: NOT_IN_CORE,
      burnReason: NOT_IN_CORE,
    },
    nested: {
      receiveUtxo: 'Outpoint',
      changeUtxos: 'Outpoint',
      transportEndpoints: 'TransferTransportEndpoint',
    },
  },
  PsbtInputInfo: {
    rust: 'src/utils.rs PsbtInputInfo',
    fields: { outpoint: 'mapped', amountSat: 'mapped', isMine: 'mapped' },
    nested: { outpoint: 'Outpoint' },
  },
  PsbtOutputInfo: {
    rust: 'src/utils.rs PsbtOutputInfo',
    fields: {
      address: 'mapped',
      scriptPubkeyHex: 'mapped',
      amountSat: 'mapped',
      isOpReturn: 'mapped',
      isMine: 'mapped',
    },
  },
  PsbtInspection: {
    rust: 'src/utils.rs PsbtInspection',
    fields: {
      txid: 'mapped',
      inputs: 'mapped',
      outputs: 'mapped',
      totalInputSat: 'mapped',
      totalOutputSat: 'mapped',
      feeSat: 'mapped',
      signatureCount: 'mapped',
      sizeVbytes: 'mapped',
    },
    nested: { inputs: 'PsbtInputInfo', outputs: 'PsbtOutputInfo' },
  },
  SpvProofFill: {
    rust: 'src/no_wallet/spv.rs SpvProofFill, consignment set by the binding',
    fields: {
      withoutProof: 'mapped',
      rewritten: 'mapped',
      consignment: 'mapped',
    },
    nested: { withoutProof: 'WitnessWithoutProof' },
  },
  WitnessWithoutProof: {
    rust: 'src/no_wallet/spv.rs WitnessWithoutProof',
    fields: { txid: 'mapped', details: 'mapped' },
  },
  WalletDescriptors: {
    rust: 'bindings/wasm/src/lib.rs WalletDescriptors',
    fields: { colored: 'mapped', vanilla: 'mapped' },
  },
  ExportedContract: {
    rust: 'bindings/wasm/src/lib.rs ExportedContract',
    fields: { contract: 'mapped', media: 'mapped' },
  },
  ReceiveData: {
    rust: 'src/wallet/offline.rs ReceiveData',
    fields: {
      invoice: 'mapped',
      recipientId: 'mapped',
      expirationTimestamp: 'mapped',
      batchTransferIdx: 'mapped',
      publicKey: 'mapped',
      address: 'mapped',
    },
  },
  InvoiceData: {
    rust: 'src/wallet/offline.rs InvoiceData',
    fields: {
      recipientId: 'mapped',
      assetSchema: 'mapped',
      assetId: 'mapped',
      assignment: 'mapped',
      assignmentName: 'mapped',
      network: 'mapped',
      expirationTimestamp: 'mapped',
      transportEndpoints: 'mapped',
      publicKey: 'mapped',
      encryption: 'mapped',
      unknownQueryParams: 'mapped',
    },
  },
  OperationResult: {
    rust: 'src/wallet/online.rs OperationResult',
    fields: {
      txid: 'mapped',
      batchTransferIdx: 'mapped',
      entropy: 'mapped',
    },
  },
  SendBeginResult: {
    rust: 'src/wallet/online.rs SendBeginResult',
    fields: {
      psbt: 'internal',
      batchTransferIdx: 'sendEnd returns it',
      details: 'sendEnd returns what the adapter needs',
    },
  },
  BurnBeginResult: {
    rust: 'src/wallet/online.rs BurnBeginResult',
    fields: {
      psbt: 'internal',
      batchTransferIdx: 'internal',
      details: 'burnEnd returns what the adapter needs',
    },
  },
  LinkBeginResult: {
    rust: 'src/wallet/online.rs LinkBeginResult',
    fields: {
      psbt: 'internal',
      batchTransferIdx: 'internal',
      details: 'linkEnd returns what the adapter needs',
    },
  },
  InflateBeginResult: {
    rust: 'src/wallet/online.rs InflateBeginResult',
    fields: {
      psbt: 'internal',
      batchTransferIdx: 'inflateEnd returns it',
      details: 'inflateEnd returns what the adapter needs',
    },
  },
  RefreshedTransfer: {
    rust: 'src/wallet/online.rs RefreshedTransfer',
    // `failure` is a JS `Error`: its `code` is the variant, from
    // RGB_LIB_ERROR_VARIANTS (generated from src/error.rs), and its other
    // properties are the variant fields in camelCase.
    fields: { updatedStatus: 'mapped', failure: 'mapped' },
  },
  ReceivedMint: {
    rust: 'src/wallet/objects.rs ReceivedMint',
    fields: {
      opid: 'mapped',
      lockId: 'mapped',
      amount: 'mapped',
      beforeBlock: 'mapped',
      evmChainId: 'mapped',
      bridgeContract: 'mapped',
    },
  },
  // `inspectConsignment` (src/no_wallet/inspection.rs). Externally tagged
  // enums (`bridgeLocation`, `rejectList`, `globals`, `metadata`) are decoded
  // in place, not as struct tables.
  ConsignmentInspection: {
    rust: 'src/no_wallet/inspection.rs ConsignmentInspection',
    fields: {
      consignmentId: 'mapped',
      version: 'mapped',
      isTransfer: 'mapped',
      assetId: 'mapped',
      assetSchema: 'mapped',
      genesis: 'mapped',
      witnesses: 'mapped',
    },
    nested: { genesis: 'RgbGenesisInfo', witnesses: 'RgbInspection' },
  },
  RgbGenesisInfo: {
    rust: 'src/no_wallet/inspection.rs RgbGenesisInfo',
    fields: {
      chainNet: 'mapped',
      timestamp: 'mapped',
      issuer: 'mapped',
      name: 'mapped',
      ticker: 'mapped',
      details: 'mapped',
      precision: 'mapped',
      issuedSupply: 'mapped',
      maxSupply: 'mapped',
      linkedFromContract: 'mapped',
      bridgeLocation: 'mapped',
      rejectList: 'mapped',
      media: 'mapped',
      outputs: 'mapped',
    },
    nested: { media: 'RgbMediaInfo', outputs: 'RgbOutputInfo' },
  },
  RgbMediaInfo: {
    rust: 'src/no_wallet/inspection.rs RgbMediaInfo',
    fields: { digest: 'mapped', mime: 'mapped' },
  },
  RgbInspection: {
    rust: 'src/no_wallet/inspection.rs RgbInspection',
    fields: {
      txid: 'mapped',
      closeMethod: 'mapped',
      commitmentHex: 'mapped',
      operations: 'mapped',
    },
    nested: { operations: 'RgbOperationInfo' },
  },
  RgbOperationInfo: {
    rust: 'src/no_wallet/inspection.rs RgbOperationInfo',
    fields: {
      assetId: 'mapped',
      committedTransitionCount: 'mapped',
      committedInputCount: 'mapped',
      transitions: 'mapped',
      checkedSchema: 'always null: only inspectFascia checks a schema',
    },
    nested: { transitions: 'RgbTransitionInfo' },
  },
  RgbTransitionInfo: {
    rust: 'src/no_wallet/inspection.rs RgbTransitionInfo',
    fields: {
      type: 'mapped',
      opid: 'mapped',
      inputs: 'mapped',
      outputs: 'mapped',
      globals: 'mapped',
      metadata: 'mapped',
    },
    nested: { inputs: 'RgbInputInfo', outputs: 'RgbOutputInfo' },
  },
  RgbInputInfo: {
    rust: 'src/no_wallet/inspection.rs RgbInputInfo',
    fields: { opout: 'mapped', vin: 'mapped', assignment: 'mapped' },
    nested: { opout: 'Opout' },
  },
  Opout: {
    rust: 'src/no_wallet/inspection.rs Opout',
    fields: { opid: 'mapped', assignmentType: 'mapped', index: 'mapped' },
  },
  RgbOutputInfo: {
    rust: 'src/no_wallet/inspection.rs RgbOutputInfo',
    fields: {
      txid: 'mapped',
      vout: 'mapped',
      blinding: 'mapped',
      assignment: 'mapped',
      isConcealed: 'mapped',
      recipientId: 'mapped',
      isOurs: 'always null: the inspection has no wallet',
      isTerminal: 'mapped',
    },
  },
  // `validateConsignment` (src/no_wallet/validation.rs). `status` and
  // `warnings` are externally tagged enums, decoded in place.
  ConsignmentValidation: {
    rust: 'src/no_wallet/validation.rs ConsignmentValidation',
    fields: {
      consignmentId: 'mapped',
      isTransfer: 'mapped',
      assetId: 'mapped',
      assetSchema: 'mapped',
      safeHeight: 'mapped',
      witnesses: 'mapped',
      warnings: 'mapped',
      inspection: 'mapped',
    },
    nested: {
      witnesses: 'ValidatedWitness',
      inspection: 'ConsignmentInspection',
    },
  },
  ValidatedWitness: {
    rust: 'src/no_wallet/validation.rs ValidatedWitness',
    fields: { txid: 'mapped', status: 'mapped', fromConsignment: 'mapped' },
  },
  AssignmentsCollection: {
    // Only inside the InsufficientAssignments error.
    rust: 'src/wallet/online.rs AssignmentsCollection',
    fields: {
      fungible: 'mapped',
      nonFungible: 'mapped',
      inflation: 'mapped',
      link: 'mapped',
      mint: 'mapped',
    },
  },
} as const satisfies Record<string, StructTable>;

export type StructName = keyof typeof FIELDS;

/** The struct each Wallet result holds (alone, in a list, or as Map values). */
export const RESULTS: Readonly<Record<string, StructName | null>> = {
  getAddress: null,
  getBtcBalance: 'BtcBalance',
  getAssetBalance: 'Balance',
  getFeeEstimation: null,
  listAssets: 'Assets',
  listUnspents: 'Unspent',
  listTransactions: 'Transaction',
  listTransfers: 'Transfer',
  blindReceive: 'ReceiveData',
  witnessReceive: 'ReceiveData',
  invoiceData: 'InvoiceData',
  issueAssetNia: 'AssetNIA',
  issueAssetIfa: 'AssetIFA',
  issueAssetUda: 'AssetUDA',
  issueAssetCfa: 'AssetCFA',
  issueAssetBfa: 'AssetBFA',
  createUtxosBegin: null,
  createUtxosEnd: null,
  sendBtcBegin: null,
  sendBtcEnd: null,
  listPendingVanillaTxs: 'PendingVanillaTx',
  abortPendingVanillaTx: null,
  sendBegin: 'SendBeginResult',
  sendEnd: 'OperationResult',
  inflateBegin: 'InflateBeginResult',
  inflateEnd: 'OperationResult',
  burnBegin: 'BurnBeginResult',
  burnEnd: 'OperationResult',
  failTransfers: null,
  refresh: 'RefreshedTransfer',
  getReceivedMint: 'ReceivedMint',
  getConsignment: null,
  getAssetMetadata: 'Metadata',
  checkIndexerUrl: null,
  inspectConsignment: 'ConsignmentInspection',
  validateConsignment: 'ConsignmentValidation',
  inspectPsbt: 'PsbtInspection',
  getDescriptors: 'WalletDescriptors',
  exportContract: 'ExportedContract',
  fillSpvProofs: 'SpvProofFill',
  checkProxyUrl: null,
  importContract: null,
  drainToBegin: null,
  drainToEnd: null,
  deleteTransfers: null,
  linkBegin: 'LinkBeginResult',
  linkEnd: 'OperationResult',
  // The one-step calls (beta.9): each returns what its end returns.
  createUtxos: null,
  sendBtc: null,
  send: 'OperationResult',
  inflate: 'OperationResult',
  burn: 'OperationResult',
  link: 'OperationResult',
  drainTo: null,
};

/**
 * Paths of the keys in `value` that the table of `struct` does not list,
 * through nested structs, lists, Options and Map values. For tests.
 */
export function unknownFields(
  struct: StructName,
  value: unknown,
  path = '$'
): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value))
    return value.flatMap((v, i) => unknownFields(struct, v, `${path}[${i}]`));
  if (value instanceof Map)
    return [...value.values()].flatMap((v, i) =>
      unknownFields(struct, v, `${path}{${i}}`)
    );
  if (typeof value !== 'object') return [];
  const table: StructTable = FIELDS[struct];
  const out: string[] = [];
  for (const [key, item] of Object.entries(value)) {
    const at = `${path}.${key}`;
    if (!Object.hasOwn(table.fields, key)) {
      out.push(at);
      continue;
    }
    if (struct === 'RefreshedTransfer' && key === 'failure') {
      out.push(...unknownErrorFields(item, at));
      continue;
    }
    const child = table.nested?.[key] as StructName | undefined;
    if (child) out.push(...unknownFields(child, item, at));
    const mapped = table.maps?.[key] as StructName | undefined;
    if (mapped && item !== null && typeof item === 'object')
      for (const [k, v] of Object.entries(item))
        out.push(...unknownFields(mapped, v, `${at}[${JSON.stringify(k)}]`));
  }
  return out;
}

/** Properties of every error the runtime throws, besides the variant fields. */
const ERROR_KEYS = ['code', 'name', 'message', 'stack'];

/** snake_case → camelCase, as the binding names the fields of an error. */
function camel(name: string): string {
  return name.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

/** The same for an `Error` value: an unknown variant or field. */
function unknownErrorFields(value: unknown, path: string): string[] {
  if (value === null || typeof value !== 'object') return [];
  const variant = (value as { code?: unknown }).code;
  if (
    typeof variant !== 'string' ||
    !Object.hasOwn(RGB_LIB_ERROR_VARIANTS, variant)
  )
    return [`${path}.${String(variant)}`];
  const at = `${path}.${variant}`;
  const known = Object.fromEntries(
    Object.entries(RGB_LIB_ERROR_VARIANTS[variant] ?? {}).map(
      ([name, type]) => [camel(name), type]
    )
  );
  const out: string[] = [];
  for (const [key, item] of Object.entries(value)) {
    if (ERROR_KEYS.includes(key)) continue;
    if (!Object.hasOwn(known, key)) out.push(`${at}.${key}`);
    else if (known[key] === 'AssignmentsCollection')
      out.push(...unknownFields('AssignmentsCollection', item, `${at}.${key}`));
  }
  return out;
}

// ── scalar decoders ─────────────────────────────────────────────────────────

const U64_MAX = 2n ** 64n - 1n;
const I64_MIN = -(2n ** 63n);
const I64_MAX = 2n ** 63n - 1n;
const SAFE = BigInt(Number.MAX_SAFE_INTEGER);

function invalid(field: string): never {
  throw new RgbLibWebError(
    'INVALID_NATIVE_RESPONSE',
    `Invalid rgb-lib-wasm ${field}`
  );
}
/** The same code with a message of its own (kept from the earlier mappers). */
function rejected(message: string): never {
  throw new RgbLibWebError('INVALID_NATIVE_RESPONSE', message);
}

/** A plain object (a Rust struct); a `Map` or an array is not one. */
export function record(value: unknown, field: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object') invalid(field);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) invalid(field);
  return value as Record<string, unknown>;
}
function list(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value)) invalid(field);
  return value;
}
function absent(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}
export function str(value: unknown, field: string): string {
  if (typeof value !== 'string') invalid(field);
  return value;
}
function optStr(value: unknown, field: string): string | null {
  return absent(value) ? null : str(value, field);
}
/** A `String` field that the old readers took as optional. */
function needStr(value: unknown, field: string, missing: string): string {
  if (absent(value)) rejected(`Missing ${missing}`);
  return str(value, field);
}
export function bool(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') invalid(field);
  return value;
}

const INT_RANGES = {
  u8: [0, 0xff],
  u16: [0, 0xffff],
  u32: [0, 0xffff_ffff],
  i32: [-0x8000_0000, 0x7fff_ffff],
} as const;

/** u8 / u32 / i32: a number within the Rust type's range. */
export function int(
  value: unknown,
  field: string,
  type: keyof typeof INT_RANGES
): number {
  const [min, max] = INT_RANGES[type];
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    invalid(field);
  return value;
}

/** u64 / i64: a BigInt (or a safe integer number) within the Rust range. */
function big(value: unknown, field: string, signed = false): bigint {
  const [min, max] = signed ? [I64_MIN, I64_MAX] : [0n, U64_MAX];
  if (typeof value === 'bigint') {
    if (value < min || value > max) invalid(field);
    return value;
  }
  if (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    (signed || value >= 0)
  )
    return BigInt(value);
  return invalid(field);
}
function optBig(value: unknown, field: string): bigint | null {
  return absent(value) ? null : big(value, field);
}

function known<T extends string>(
  value: string,
  values: readonly T[],
  field: string
): T {
  if (!values.includes(value as T)) rejected(`Unknown rgb-lib-wasm ${field}`);
  return value as T;
}

// ── public number projection ────────────────────────────────────────────────

/**
 * An exact integer that is not an RGB amount (sats, a timestamp) as a core
 * `number`, or AMOUNT_OVERFLOW. RGB amounts stay `bigint`.
 */
export function toNumber(value: bigint, field: string): number {
  if (value > SAFE || value < -SAFE)
    throw new RgbLibWebError(
      'AMOUNT_OVERFLOW',
      `${field} cannot be represented by the numeric SDK field`
    );
  return Number(value);
}

// ── assignments ─────────────────────────────────────────────────────────────

const ASSIGNMENT_TYPES = [
  'Fungible',
  'NonFungible',
  'InflationRight',
  'MintRight',
  'LinkRight',
  'Any',
] as const;
type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

/** `Assignment`, externally tagged: `"Any"` or `{ Fungible: 10n }`. */
export interface Assignment {
  type: AssignmentType;
  /** For Fungible and InflationRight; null for the others. */
  amount: bigint | null;
}

export function decodeAssignment(value: unknown): Assignment {
  let type: string;
  let amount: bigint | null = null;
  if (typeof value === 'string') {
    type = value;
  } else {
    const entries = Object.entries(record(value, 'assignment'));
    if (entries.length !== 1) invalid('assignment');
    const [tag, inner] = entries[0]!;
    type = tag;
    amount = big(inner, 'assignment amount');
  }
  const known_ = known(type, ASSIGNMENT_TYPES, 'assignment');
  const amounted = known_ === 'Fungible' || known_ === 'InflationRight';
  if (amounted && amount === null) rejected('Missing assignment amount');
  if (!amounted && amount !== null) rejected('Unexpected assignment amount');
  return { type: known_, amount };
}
function optAssignment(value: unknown): Assignment | null {
  return absent(value) ? null : decodeAssignment(value);
}

/** An `Assignment` in the wire form the runtime takes: `"Any"` or `{ Fungible: 10n }`. */
export function encodeAssignment(value: Assignment): unknown {
  return value.amount === null ? value.type : { [value.type]: value.amount };
}

export function publicAssignment(value: Assignment): WalletAssignment {
  if (value.amount === null) return { type: value.type };
  return { type: value.type, amount: value.amount };
}

// ── balances, unspents, transactions ────────────────────────────────────────

export interface Balance {
  settled: bigint;
  future: bigint;
  spendable: bigint;
}

export function decodeBalance(value: unknown): Balance {
  const v = record(value, 'balance');
  return {
    settled: big(v.settled, 'settled balance'),
    future: big(v.future, 'future balance'),
    spendable: big(v.spendable, 'spendable balance'),
  };
}
/** An RGB balance: exact `bigint`s, as rgb-lib gives them. */
export function publicBalance(value: Balance) {
  return {
    settled: value.settled,
    future: value.future,
    spendable: value.spendable,
  };
}
/** A BTC balance keychain in sats: `number`s (21e14 < 2^53). */
function publicSatBalance(value: Balance) {
  return {
    settled: toNumber(value.settled, 'settled'),
    future: toNumber(value.future, 'future'),
    spendable: toNumber(value.spendable, 'spendable'),
  };
}

export interface BtcBalance {
  vanilla: Balance;
  colored: Balance;
}
export function decodeBtcBalance(value: unknown): BtcBalance {
  const v = record(value, 'BTC balance');
  return {
    vanilla: decodeBalance(v.vanilla),
    colored: decodeBalance(v.colored),
  };
}
export function publicBtcBalance(value: BtcBalance) {
  return {
    vanilla: publicSatBalance(value.vanilla),
    colored: publicSatBalance(value.colored),
  };
}

export interface Outpoint {
  txid: string;
  vout: number;
}
function decodeOutpoint(value: unknown): Outpoint {
  const v = record(value, 'outpoint');
  return {
    txid: str(v.txid, 'outpoint txid'),
    vout: int(v.vout, 'vout', 'u32'),
  };
}
function optOutpoint(value: unknown): Outpoint | null {
  return absent(value) ? null : decodeOutpoint(value);
}

export interface Unspent {
  utxo: {
    outpoint: Outpoint;
    btcAmount: bigint;
    colorable: boolean;
    exists: boolean;
  };
  rgbAllocations: {
    assetId: string | null;
    assignment: Assignment;
    settled: boolean;
  }[];
  pendingBlinded: number;
}

export function decodeUnspents(value: unknown): Unspent[] {
  return list(value, 'unspents').map((item) => {
    const v = record(item, 'unspent');
    const utxo = record(v.utxo, 'utxo');
    return {
      utxo: {
        outpoint: decodeOutpoint(utxo.outpoint),
        btcAmount: big(utxo.btcAmount, 'btcAmount'),
        colorable: bool(utxo.colorable, 'colorable'),
        exists: bool(utxo.exists, 'exists'),
      },
      rgbAllocations: list(v.rgbAllocations, 'allocations').map((a) => {
        const r = record(a, 'allocation');
        return {
          assetId: optStr(r.assetId, 'allocation asset ID'),
          assignment: decodeAssignment(r.assignment),
          settled: bool(r.settled, 'settled'),
        };
      }),
      pendingBlinded: int(v.pendingBlinded, 'pending blinded', 'u32'),
    };
  });
}
export function publicUnspent(value: Unspent): WalletUnspent {
  return {
    utxo: {
      ...value.utxo,
      btcAmount: toNumber(value.utxo.btcAmount, 'btcAmount'),
    },
    pendingBlinded: value.pendingBlinded,
    rgbAllocations: value.rgbAllocations.map((a) => ({
      assetId: a.assetId ?? undefined,
      assignment: publicAssignment(a.assignment),
      settled: a.settled,
    })),
  };
}

const TRANSACTION_TYPES: readonly TransactionType[] = [
  'RgbSend',
  'Drain',
  'CreateUtxos',
  'SendBtc',
  'Incoming',
];

export interface WalletTransaction {
  transactionType: TransactionType;
  txid: string;
  received: bigint;
  sent: bigint;
  fee: bigint;
  confirmationTime: { height: number; timestamp: bigint } | null;
}

export function decodeTransactions(value: unknown): WalletTransaction[] {
  return list(value, 'transactions').map((item) => {
    const v = record(item, 'transaction');
    const time = absent(v.confirmationTime)
      ? null
      : record(v.confirmationTime, 'confirmation time');
    const type = str(v.transactionType, 'transaction type');
    return {
      txid: str(v.txid, 'txid'),
      received: big(v.received, 'received'),
      sent: big(v.sent, 'sent'),
      fee: big(v.fee, 'fee'),
      confirmationTime: time && {
        height: int(time.height, 'height', 'u32'),
        timestamp: big(time.timestamp, 'confirmation timestamp'),
      },
      transactionType: known(type, TRANSACTION_TYPES, 'transaction type'),
    };
  });
}
const PENDING_VANILLA_TYPES: readonly PendingVanillaTx['type'][] = [
  'CreateUtxos',
  'Drain',
  'SendBtc',
];
export function decodePendingVanillaTxs(value: unknown): PendingVanillaTx[] {
  return list(value, 'pending transactions').map((item) => {
    const v = record(item, 'pending transaction');
    return {
      txid: str(v.txid, 'txid'),
      type: known(
        str(v.type, 'pending transaction type'),
        PENDING_VANILLA_TYPES,
        'pending transaction type'
      ),
    };
  });
}
export function publicTransaction(value: WalletTransaction): Transaction {
  return {
    txid: value.txid,
    transactionType: value.transactionType,
    received: toNumber(value.received, 'received'),
    sent: toNumber(value.sent, 'sent'),
    fee: toNumber(value.fee, 'fee'),
    confirmationTime: value.confirmationTime
      ? {
          height: value.confirmationTime.height,
          timestamp: toNumber(
            value.confirmationTime.timestamp,
            'confirmation timestamp'
          ),
        }
      : undefined,
  };
}

// ── assets ──────────────────────────────────────────────────────────────────

export interface Media {
  filePath: string;
  digest: string;
  mime: string;
}
interface AssetBase {
  assetId: string;
  ticker: string;
  name: string;
  details: string | null;
  precision: number;
  timestamp: bigint;
  addedAt: bigint;
  balance: Balance;
  media: Media | null;
}
export interface AssetNia extends AssetBase {
  issuedSupply: bigint;
}
/** IFA and BFA may have no ticker (rgb-lib-wasm 1.0.0-beta.9): `null`. */
export interface AssetIfaExact extends Omit<AssetBase, 'ticker'> {
  ticker: string | null;
  initialSupply: bigint;
  maxSupply: bigint;
  knownCirculatingSupply: bigint;
  rejectListUrl: string | null;
}
/** A BFA is issued with no units: its supply is what was minted. */
export interface AssetBfaExact extends Omit<AssetBase, 'ticker'> {
  ticker: string | null;
  knownCirculatingSupply: bigint;
  rejectListUrl: string | null;
}
export interface TokenLight {
  index: number;
  ticker: string | null;
  name: string | null;
  details: string | null;
  embeddedMedia: boolean;
  media: Media | null;
  /** By attachment index. */
  attachments: { key: number; media: Media }[];
  reserves: boolean;
}
export interface AssetUda extends AssetBase {
  token: TokenLight | null;
}
export type AssetCfa = Omit<AssetBase, 'ticker'> & { issuedSupply: bigint };
export interface Assets {
  nia: AssetNia[];
  uda: AssetUda[];
  cfa: AssetCfa[];
  ifa: AssetIfaExact[];
  bfa: AssetBfaExact[];
}

function decodeMedia(value: unknown): Media | null {
  if (absent(value)) return null;
  const m = record(value, 'media');
  return {
    filePath: str(m.filePath, 'media path'),
    digest: str(m.digest, 'media digest'),
    mime: str(m.mime, 'media mime'),
  };
}
function decodeBase(v: Record<string, unknown>) {
  return {
    assetId: str(v.assetId, 'asset ID'),
    name: str(v.name, 'asset name'),
    details: optStr(v.details, 'details'),
    precision: int(v.precision, 'precision', 'u8'),
    timestamp: big(v.timestamp, 'timestamp', true),
    addedAt: big(v.addedAt, 'addedAt', true),
    balance: decodeBalance(v.balance),
    media: decodeMedia(v.media),
  };
}
/**
 * `Option<RgbRejectListInfo>`, externally tagged: `{ Url: "…" }` or
 * `{ Evm: { chainId, address } }`. Core has only a URL field.
 */
function rejectListUrl(value: unknown): string | null {
  if (absent(value)) return null;
  const entries = Object.entries(record(value, 'reject list'));
  if (entries.length !== 1) invalid('reject list');
  const [variant, inner] = entries[0]!;
  if (variant === 'Url') return str(inner, 'reject list URL');
  if (variant === 'Evm') {
    record(inner, 'reject list contract');
    return null;
  }
  return rejected('Unknown rgb-lib-wasm reject list');
}

/** A supply that is a `u64` in Rust; the old readers took it as optional. */
function supply(value: unknown, field: string, name: string): bigint {
  if (absent(value)) rejected(`Missing ${name}`);
  return big(value, field);
}

export function decodeNia(value: unknown): AssetNia {
  const v = record(value, 'asset');
  const base = decodeBase(v);
  return {
    ...base,
    ticker: needStr(v.ticker, 'ticker', 'ticker'),
    issuedSupply: supply(v.issuedSupply, 'issued supply', 'issuedSupply'),
  };
}
function decodeToken(value: unknown): TokenLight | null {
  if (absent(value)) return null;
  const t = record(value, 'token');
  // A BTreeMap<u8, Media>: keys are the attachment indexes, as strings.
  const attachments = Object.entries(
    record(t.attachments, 'token attachments')
  ).map(([key, media]) => {
    if (!/^(0|[1-9]\d{0,2})$/.test(key) || Number(key) > 255)
      invalid('token attachment index');
    return { key: Number(key), media: decodeMedia(media) ?? invalid('media') };
  });
  return {
    index: int(t.index, 'token index', 'u32'),
    ticker: optStr(t.ticker, 'token ticker'),
    name: optStr(t.name, 'token name'),
    details: optStr(t.details, 'token details'),
    embeddedMedia: bool(t.embeddedMedia, 'embeddedMedia'),
    media: decodeMedia(t.media),
    attachments: attachments.sort((a, b) => a.key - b.key),
    reserves: bool(t.reserves, 'reserves'),
  };
}
export function decodeUda(value: unknown): AssetUda {
  const v = record(value, 'asset');
  return {
    ...decodeBase(v),
    ticker: needStr(v.ticker, 'ticker', 'ticker'),
    token: decodeToken(v.token),
  };
}
/** A CFA has no ticker. */
export function decodeCfa(value: unknown): AssetCfa {
  const v = record(value, 'asset');
  return {
    ...decodeBase(v),
    issuedSupply: supply(v.issuedSupply, 'issued supply', 'issuedSupply'),
  };
}
/**
 * An IFA or BFA ticker: a non-empty string, or `null` for an asset issued
 * without one (rgb-lib-wasm 1.0.0-beta.9). A missing field or `''` is not
 * a beta.9 value.
 */
function optTicker(value: unknown): string | null {
  if (value === null) return null;
  return needStr(value, 'ticker', 'ticker');
}
export function decodeIfa(value: unknown): AssetIfaExact {
  const v = record(value, 'asset');
  const base = decodeBase(v);
  return {
    ...base,
    ticker: optTicker(v.ticker),
    initialSupply: supply(v.initialSupply, 'initial supply', 'initialSupply'),
    maxSupply: supply(v.maxSupply, 'max supply', 'maxSupply'),
    knownCirculatingSupply: supply(
      v.knownCirculatingSupply,
      'circulating supply',
      'knownCirculatingSupply'
    ),
    rejectListUrl: rejectListUrl(v.rejectList),
  };
}
export function decodeBfa(value: unknown): AssetBfaExact {
  const v = record(value, 'asset');
  const base = decodeBase(v);
  return {
    ...base,
    ticker: optTicker(v.ticker),
    knownCirculatingSupply: supply(
      v.knownCirculatingSupply,
      'circulating supply',
      'knownCirculatingSupply'
    ),
    rejectListUrl: rejectListUrl(v.rejectList),
  };
}

/**
 * `getAssetMetadata`: the contract's genesis data. Supplies are exact
 * bigints. `ticker` is always there: `null` for a CFA and for an IFA or BFA
 * issued without one, as rgb-lib gives it; any other absent optional field
 * is left out.
 */
export function decodeAssetMetadata(value: unknown): AssetMetadata {
  const v = record(value, 'asset metadata');
  const ticker = optStr(v.ticker, 'ticker');
  const details = optStr(v.details, 'details');
  const url = rejectListUrl(v.rejectList);
  const from = optStr(v.linkedFromContract, 'linked from contract');
  const to = optStr(v.linkedToContract, 'linked to contract');
  return {
    assetSchema: known(
      str(v.assetSchema, 'asset schema'),
      ASSET_SCHEMAS,
      'asset schema'
    ),
    name: str(v.name, 'asset name'),
    precision: int(v.precision, 'precision', 'u8'),
    ticker,
    ...(details !== null ? { details } : {}),
    timestamp: toNumber(big(v.timestamp, 'timestamp', true), 'timestamp'),
    initialSupply: big(v.initialSupply, 'initial supply'),
    maxSupply: big(v.maxSupply, 'max supply'),
    knownCirculatingSupply: big(v.knownCirculatingSupply, 'circulating supply'),
    ...(url !== null ? { rejectListUrl: url } : {}),
    ...(from !== null ? { linkedFromContract: from } : {}),
    ...(to !== null ? { linkedToContract: to } : {}),
  };
}

/** `Assets`: each bucket is `Option<Vec<…>>`; an absent one is empty. */
export function decodeAssets(value: unknown): Assets {
  const v = record(value, 'assets');
  const bucket = <T>(items: unknown, decode: (x: unknown) => T): T[] =>
    absent(items) ? [] : list(items, 'assets').map(decode);
  return {
    nia: bucket(v.nia, decodeNia),
    uda: bucket(v.uda, decodeUda),
    cfa: bucket(v.cfa, decodeCfa),
    ifa: bucket(v.ifa, decodeIfa),
    bfa: bucket(v.bfa, decodeBfa),
  };
}

function publicBase(value: Omit<AssetBase, 'ticker'>) {
  return {
    assetId: value.assetId,
    name: value.name,
    details: value.details ?? undefined,
    precision: value.precision,
    timestamp: toNumber(value.timestamp, 'timestamp'),
    addedAt: toNumber(value.addedAt, 'addedAt'),
    balance: publicBalance(value.balance),
    media: value.media ?? undefined,
  };
}
export function publicNia(value: AssetNia): AssetNIA {
  return {
    ...publicBase(value),
    ticker: value.ticker,
    issuedSupply: value.issuedSupply,
  };
}
export function publicIfa(value: AssetIfaExact): AssetIfa {
  return {
    ...publicBase(value),
    ticker: value.ticker,
    initialSupply: value.initialSupply,
    maxSupply: value.maxSupply,
    knownCirculatingSupply: value.knownCirculatingSupply,
    rejectListUrl: value.rejectListUrl ?? undefined,
  };
}
export function publicBfa(value: AssetBfaExact): AssetBfa {
  return {
    ...publicBase(value),
    ticker: value.ticker,
    knownCirculatingSupply: value.knownCirculatingSupply,
    rejectListUrl: value.rejectListUrl ?? undefined,
  };
}
function publicMedia(value: Media | null) {
  return value === null ? undefined : { ...value };
}
export function publicUda(value: AssetUda): AssetUDA {
  const { token } = value;
  return {
    ...publicBase(value),
    ticker: value.ticker,
    ...(token === null
      ? {}
      : {
          token: {
            index: token.index,
            ticker: token.ticker ?? undefined,
            name: token.name ?? undefined,
            details: token.details ?? undefined,
            embeddedMedia: token.embeddedMedia,
            media: publicMedia(token.media),
            attachments: token.attachments.map(({ key, media }) => ({
              key,
              filePath: media.filePath,
              mime: media.mime,
              digest: media.digest,
            })),
            reserves: token.reserves,
          },
        }),
  };
}
export function publicCfa(value: AssetCfa): AssetCFA {
  return {
    ...publicBase(value),
    issuedSupply: value.issuedSupply,
  };
}
export function publicAssets(value: Assets): WalletListAssets {
  return {
    nia: value.nia.map(publicNia),
    ifa: value.ifa.map(publicIfa),
    cfa: value.cfa.map(publicCfa),
    uda: value.uda.map(publicUda),
    bfa: value.bfa.map(publicBfa),
  };
}

// ── transfers ───────────────────────────────────────────────────────────────

const TRANSFER_STATUSES: readonly TransferStatus[] = [
  'Initiated',
  'WaitingCounterparty',
  'WaitingSafeHeight',
  'WaitingBroadcast',
  'WaitingConfirmations',
  'Settled',
  'Failed',
];
const TRANSFER_KINDS = [
  'Issuance',
  'ReceiveBlind',
  'ReceiveWitness',
  'Send',
  'Inflation',
  'Burn',
  'Mint',
  'Link',
] as const;

export interface Transfer {
  idx: number;
  batchTransferIdx: number;
  createdAt: bigint;
  updatedAt: bigint;
  status: TransferStatus;
  requestedAssignment: Assignment | null;
  assignments: Assignment[];
  kind: (typeof TRANSFER_KINDS)[number];
  txid: string | null;
  recipientId: string | null;
  receiveUtxo: Outpoint | null;
  /** RGB change can be spread over several UTXOs. */
  changeUtxos: Outpoint[];
  expiration: bigint | null;
  transportEndpoints: {
    endpoint: string;
    transportType: (typeof TRANSPORT_TYPES)[number];
    used: boolean;
  }[];
  invoiceString: string | null;
}

export function decodeTransferStatus(value: unknown, field: string) {
  return known(str(value, field), TRANSFER_STATUSES, 'transfer status');
}

export function decodeTransfers(value: unknown): Transfer[] {
  return list(value, 'transfers').map((item) => {
    const v = record(item, 'transfer');
    const transfer = {
      idx: int(v.idx, 'transfer idx', 'i32'),
      batchTransferIdx: int(v.batchTransferIdx, 'batch transfer idx', 'i32'),
      createdAt: big(v.createdAt, 'createdAt', true),
      updatedAt: big(v.updatedAt, 'updatedAt', true),
      status: str(v.status, 'transfer status'),
      requestedAssignment: optAssignment(v.requestedAssignment),
      assignments: list(v.assignments, 'assignments').map(decodeAssignment),
      kind: str(v.kind, 'transfer kind'),
      txid: optStr(v.txid, 'txid'),
      recipientId: optStr(v.recipientId, 'recipient ID'),
      receiveUtxo: optOutpoint(v.receiveUtxo),
      changeUtxos: list(v.changeUtxos, 'change UTXOs').map(decodeOutpoint),
      expiration: optBig(v.expirationTimestamp, 'expiration'),
      transportEndpoints: list(v.transportEndpoints, 'transport endpoints').map(
        (x) => {
          const e = record(x, 'transport endpoint');
          return {
            endpoint: str(e.endpoint, 'endpoint'),
            transportType: known(
              str(e.transportType, 'transport type'),
              TRANSPORT_TYPES,
              'transport type'
            ),
            used: bool(e.used, 'endpoint used'),
          };
        }
      ),
      invoiceString: optStr(v.invoiceString, 'invoice string'),
    };
    return {
      ...transfer,
      status: known(transfer.status, TRANSFER_STATUSES, 'transfer status'),
      kind: known(transfer.kind, TRANSFER_KINDS, 'transfer kind'),
    };
  });
}

/**
 * The amount of one transfer. For an outgoing one it is only what was
 * requested: its assignments are change, or all the amounts of an inflation,
 * and rows of one batch share them. For an incoming one or an issuance it is
 * what the wallet got, or the invoice amount while nothing has arrived.
 */
function transferAmount({
  kind,
  requestedAssignment: requested,
  assignments,
}: Transfer): bigint | undefined {
  const incoming =
    kind === 'Issuance' || kind === 'ReceiveBlind' || kind === 'ReceiveWitness';
  const got = incoming ? assignments.filter((a) => a.type === 'Fungible') : [];
  if (got.length) return got.reduce((sum, a) => sum + a.amount!, 0n);
  return requested?.type === 'Fungible' ? requested.amount! : undefined;
}

export function publicTransfer(value: Transfer): WalletTransfer {
  const total = transferAmount(value);
  const changeUtxos = value.changeUtxos.map((o) => ({ ...o }));
  return {
    idx: value.idx,
    batchTransferIdx: value.batchTransferIdx,
    createdAt: toNumber(value.createdAt, 'createdAt'),
    updatedAt: toNumber(value.updatedAt, 'updatedAt'),
    status: value.status,
    kind: value.kind,
    requestedAssignment: value.requestedAssignment
      ? publicAssignment(value.requestedAssignment)
      : undefined,
    assignments: value.assignments.map(publicAssignment),
    ...(total !== undefined && { amount: total }),
    txid: value.txid ?? undefined,
    recipientId: value.recipientId ?? undefined,
    receiveUtxo: value.receiveUtxo ?? undefined,
    changeUtxos,
    changeUtxo: changeUtxos[0],
    expiration:
      value.expiration === null
        ? undefined
        : toNumber(value.expiration, 'expiration'),
    transportEndpoints: value.transportEndpoints,
    invoiceString: value.invoiceString ?? undefined,
  };
}

// ── receive, invoice, operations ────────────────────────────────────────────

export interface ReceiveData {
  invoice: string;
  recipientId: string;
  expirationTimestamp: bigint;
  batchTransferIdx: number;
  publicKey: string;
  /** A witness receive's address, for a later one to reuse; else null. */
  address: string | null;
}
export function decodeReceive(value: unknown): ReceiveData {
  const v = record(value, 'receive data');
  return {
    invoice: str(v.invoice, 'invoice'),
    recipientId: str(v.recipientId, 'recipient ID'),
    expirationTimestamp: big(v.expirationTimestamp, 'expiration'),
    batchTransferIdx: int(v.batchTransferIdx, 'batch transfer idx', 'i32'),
    publicKey: str(v.publicKey, 'public key'),
    address: optStr(v.address, 'receive address'),
  };
}
/** `address` is left out when absent (a blind receive). */
export function publicReceive(value: ReceiveData) {
  const { address, ...rest } = value;
  return {
    ...rest,
    expirationTimestamp: toNumber(
      value.expirationTimestamp,
      'expirationTimestamp'
    ),
    ...(address === null ? {} : { address }),
  };
}

/** rgb-lib-wasm's `BitcoinNetwork` serde names → SDK network names. */
const INVOICE_NETWORKS: Readonly<Record<string, BitcoinNetwork>> = {
  Mainnet: 'mainnet',
  Testnet: 'testnet',
  Testnet4: 'testnet4',
  Signet: 'signet',
  SignetCustom: 'signet_custom',
  Regtest: 'regtest',
};
/** beta.9 `TransportType` (`src/database/enums.rs`): its only variant. */
const TRANSPORT_TYPES = ['JsonRpc'] as const;
/**
 * Every beta.9 `AssetSchema`. Invoices, inspections and validations may name
 * any of them, also a schema the wallet does not support.
 */
const ASSET_SCHEMAS = ['Nia', 'Uda', 'Cfa', 'Ifa', 'Bfa'] as const;
/** An asset schema as the runtime names it. */
export type RuntimeAssetSchema = (typeof ASSET_SCHEMAS)[number];
const ENCRYPTIONS = ['Required', 'Unsupported', 'Optional'] as const;

export interface Invoice {
  recipientId: string;
  assetSchema: (typeof ASSET_SCHEMAS)[number] | null;
  assetId: string | null;
  assignment: Assignment;
  assignmentName: string | null;
  network: BitcoinNetwork;
  /** As the runtime names it, for the wallet network check. */
  wasmNetwork: string;
  expirationTimestamp: bigint | null;
  transportEndpoints: string[];
  publicKey: string | null;
  encryption: (typeof ENCRYPTIONS)[number];
  unknownQueryParams: Record<string, string>;
}

export function decodeInvoice(value: unknown): Invoice {
  const v = record(value, 'invoice data');
  // A HashMap<String, String>, built as a plain object
  // (serialize_maps_as_objects in bindings/wasm/src/lib.rs).
  // Required in Rust (not an Option): a missing map is a malformed response.
  const params = record(v.unknownQueryParams, 'query params');
  const expirationTimestamp = optBig(
    v.expirationTimestamp,
    'invoice expiration'
  );
  const wasmNetwork = str(v.network, 'invoice network');
  const decoded = {
    recipientId: str(v.recipientId, 'recipient ID'),
    assetSchema: optStr(v.assetSchema, 'asset schema'),
    assetId: optStr(v.assetId, 'asset ID'),
    assignment: decodeAssignment(v.assignment),
    assignmentName: optStr(v.assignmentName, 'assignment name'),
    // Own keys only: "constructor" or "__proto__" must not resolve.
    network: Object.hasOwn(INVOICE_NETWORKS, wasmNetwork)
      ? INVOICE_NETWORKS[wasmNetwork]!
      : invalid('invoice network'),
    wasmNetwork,
    expirationTimestamp,
    transportEndpoints: list(v.transportEndpoints, 'transport endpoints').map(
      (e) => str(e, 'transport endpoint')
    ),
    publicKey: optStr(v.publicKey, 'public key'),
    encryption: str(v.encryption, 'encryption'),
    // Sorted by key, so Object.keys() and JSON.stringify() are stable.
    unknownQueryParams: Object.fromEntries(
      Object.entries(params)
        .map(([key, item]) => [key, str(item, 'query param')] as const)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    ),
  };
  return {
    ...decoded,
    assetSchema:
      decoded.assetSchema === null
        ? null
        : known(decoded.assetSchema, ASSET_SCHEMAS, 'invoice schema'),
    encryption: known(decoded.encryption, ENCRYPTIONS, 'encryption'),
  };
}
export function publicInvoice(
  value: Invoice,
  encoded: string
): WalletInvoiceData {
  return {
    invoice: encoded,
    recipientId: value.recipientId,
    assetId: value.assetId ?? undefined,
    assetSchema: (value.assetSchema ?? undefined) as AssetSchema | undefined,
    assignment: publicAssignment(value.assignment),
    assignmentName: value.assignmentName ?? undefined,
    network: value.network,
    expirationTimestamp:
      value.expirationTimestamp === null
        ? null
        : toNumber(value.expirationTimestamp, 'expirationTimestamp'),
    transportEndpoints: value.transportEndpoints,
    publicKey: value.publicKey ?? undefined,
    encryption: value.encryption,
    unknownQueryParams: { ...value.unknownQueryParams },
  };
}

/** `OperationResult` of the sends, inflations, burns and links. */
export interface Operation {
  txid: string;
  batchTransferIdx: number;
  /** rgb-lib's entropy of the transfer's seal blindings (u64). */
  entropy: bigint;
}
/**
 * `getReceivedMint`: the checked mints of the recipient, one per transfer.
 * An invoice of this engine takes one transfer, so there is none (undefined)
 * or one: its lock terms, the RGB amount as `bigint` and the EVM values as
 * exact decimal strings. More than one is refused.
 */
export function decodeReceivedMints(value: unknown): ReceivedMint | undefined {
  const mints = list(value, 'received mints');
  if (mints.length === 0) return undefined;
  if (mints.length > 1) rejected('More than one received mint');
  return decodeReceivedMint(mints[0]);
}

function decodeReceivedMint(value: unknown): ReceivedMint {
  const v = record(value, 'received mint');
  return {
    opid: str(v.opid, 'opid'),
    lockId: str(v.lockId, 'lock id'),
    amount: big(v.amount, 'amount'),
    beforeBlock: big(v.beforeBlock, 'before block').toString(),
    evmChainId: big(v.evmChainId, 'EVM chain id').toString(),
    bridgeContract: str(v.bridgeContract, 'bridge contract'),
  };
}

// ── engine-only results (engine-only.ts) ────────────────────────────────────

export interface PsbtInspection {
  txid: string;
  inputs: { outpoint: Outpoint; amountSat: number; isMine: boolean }[];
  outputs: {
    /** Absent for a script with no address (an OP_RETURN). */
    address?: string;
    scriptPubkeyHex: string;
    amountSat: number;
    isOpReturn: boolean;
    isMine: boolean;
  }[];
  totalInputSat: number;
  totalOutputSat: number;
  /**
   * `totalInputSat - totalOutputSat`, or `null` when the outputs exceed the
   * inputs (rgb-lib-wasm 1.0.0-beta.9; was always a number).
   */
  feeSat: number | null;
  signatureCount: number;
  sizeVbytes: number;
}

/** Satoshi amounts fit a number: 21e14 < 2^53. */
function sats(value: unknown, field: string): number {
  return toNumber(big(value, field), field);
}

export function decodePsbtInspection(value: unknown): PsbtInspection {
  const v = record(value, 'PSBT inspection');
  return {
    txid: str(v.txid, 'txid'),
    inputs: list(v.inputs, 'PSBT inputs').map((item) => {
      const i = record(item, 'PSBT input');
      const o = record(i.outpoint, 'outpoint');
      return {
        outpoint: {
          txid: str(o.txid, 'txid'),
          vout: int(o.vout, 'vout', 'u32'),
        },
        amountSat: sats(i.amountSat, 'amountSat'),
        isMine: bool(i.isMine, 'isMine'),
      };
    }),
    outputs: list(v.outputs, 'PSBT outputs').map((item) => {
      const o = record(item, 'PSBT output');
      const address = optStr(o.address, 'address');
      return {
        ...(address === null ? {} : { address }),
        scriptPubkeyHex: str(o.scriptPubkeyHex, 'scriptPubkeyHex'),
        amountSat: sats(o.amountSat, 'amountSat'),
        isOpReturn: bool(o.isOpReturn, 'isOpReturn'),
        isMine: bool(o.isMine, 'isMine'),
      };
    }),
    totalInputSat: sats(v.totalInputSat, 'totalInputSat'),
    totalOutputSat: sats(v.totalOutputSat, 'totalOutputSat'),
    feeSat: v.feeSat === null ? null : sats(v.feeSat, 'feeSat'),
    signatureCount: int(v.signatureCount, 'signature count', 'u32'),
    sizeVbytes: sats(v.sizeVbytes, 'sizeVbytes'),
  };
}

export interface WalletDescriptors {
  colored: string;
  vanilla: string;
}

export function decodeDescriptors(value: unknown): WalletDescriptors {
  const v = record(value, 'descriptors');
  return {
    colored: str(v.colored, 'colored descriptor'),
    vanilla: str(v.vanilla, 'vanilla descriptor'),
  };
}

export interface ExportedContract {
  contract: Uint8Array;
  media: Uint8Array[];
}

function bytes(value: unknown, field: string): Uint8Array {
  if (!(value instanceof Uint8Array) || value.length === 0) invalid(field);
  return value;
}

export function decodeExportedContract(value: unknown): ExportedContract {
  const v = record(value, 'exported contract');
  return {
    contract: bytes(v.contract, 'contract'),
    media: list(v.media, 'contract media').map((m) => bytes(m, 'media')),
  };
}

export interface SpvProofFill {
  /** Witnesses the indexer gave no proof for, sorted by txid. */
  withoutProof: { txid: string; details: string }[];
  /** The consignment with the added proofs; absent when none was added. */
  consignment?: Uint8Array;
}

export function decodeSpvProofFill(value: unknown): SpvProofFill {
  const v = record(value, 'SPV proof fill');
  const rewritten = bool(v.rewritten, 'rewritten');
  const consignment = absent(v.consignment)
    ? null
    : bytes(v.consignment, 'consignment');
  if (rewritten !== (consignment !== null)) invalid('SPV proof fill');
  return {
    withoutProof: list(v.withoutProof, 'witnesses without proof').map((w) => {
      const r = record(w, 'witness without proof');
      return { txid: str(r.txid, 'txid'), details: str(r.details, 'details') };
    }),
    ...(consignment === null
      ? {}
      : { consignment: new Uint8Array(consignment) }),
  };
}

export function decodeOperation(value: unknown): Operation {
  const v = record(value, 'operation result');
  const txid = str(v.txid, 'txid');
  const batchTransferIdx = int(v.batchTransferIdx, 'batch transfer idx', 'i32');
  if (!/^[0-9a-f]{64}$/.test(txid) || batchTransferIdx < 0)
    rejected('Invalid operation result');
  return { txid, batchTransferIdx, entropy: big(v.entropy, 'entropy') };
}
export function publicOperation(value: Operation) {
  return {
    txid: value.txid,
    batchTransferIdx: value.batchTransferIdx,
    entropy: value.entropy,
  };
}

/**
 * `backupToStore` / `ensureInitialBackup`: the server version, an i64 the
 * binding sends as a BigInt (a number is accepted too). A non-negative safe
 * integer, or INVALID_NATIVE_RESPONSE.
 */
export function decodeVssVersion(value: unknown): number {
  // Number() of a bigint above 2^53 is not a safe integer, so it is refused.
  const n = typeof value === 'bigint' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0)
    rejected('Invalid VSS backup version');
  return n;
}

/** `backup`: the encrypted backup, copied so the caller owns it. */
export function decodeBackupBytes(value: unknown): Uint8Array {
  if (!(value instanceof Uint8Array) || value.length === 0)
    rejected('Invalid backup bytes');
  return value.slice();
}

/**
 * `backupStoreInfo`: `{ backupExists, serverVersion, backupRequired,
 * lastBackupError }`. The version is an i64 the binding sends as a bigint
 * (a number is accepted too), absent or null when the server has none. The
 * error is a JS `Error`; its message is kept.
 */
export function decodeVssBackupInfo(value: unknown): VssBackupInfo {
  if (typeof value !== 'object' || value === null)
    rejected('Invalid VSS backup info');
  const v = value as Record<string, unknown>;
  const version = v.serverVersion;
  const failure = v.lastBackupError;
  const error =
    failure instanceof Error
      ? failure.message
      : (failure as { message?: unknown } | null | undefined)?.message;
  if (
    typeof v.backupExists !== 'boolean' ||
    typeof v.backupRequired !== 'boolean' ||
    (failure != null && typeof error !== 'string')
  )
    rejected('Invalid VSS backup info');
  let serverVersion: number | null = null;
  if (version != null) {
    // Number() of a bigint above 2^53 is not a safe integer, so it is refused.
    const n = typeof version === 'bigint' ? Number(version) : version;
    if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0)
      rejected('Invalid VSS backup info');
    serverVersion = n;
  }
  return {
    backupExists: v.backupExists,
    serverVersion,
    backupRequired: v.backupRequired,
    lastBackupError: failure == null ? null : (error as string),
  };
}

/**
 * `getConsignment`: the consignment bytes, copied so the caller owns them, or
 * `undefined` when the transfer has none (`null`).
 */
export function decodeConsignmentBytes(value: unknown): Uint8Array | undefined {
  if (absent(value)) return undefined;
  if (!(value instanceof Uint8Array) || value.length === 0)
    rejected('Invalid consignment bytes');
  return value.slice();
}

/**
 * The asset of a `ConsignmentInspection` (bundle filter `Terminals`) when one
 * of its terminal operations on that asset holds the transition `opid`, else
 * `undefined`. Only the fields read here are checked.
 */
export function inspectedMintAsset(
  value: unknown,
  opid: string
): string | undefined {
  const v = record(value, 'consignment inspection');
  const assetId = str(v.assetId, 'inspected asset id');
  const carries = list(v.witnesses, 'inspected witnesses').some((w) =>
    list(
      record(w, 'inspected witness').operations,
      'inspected operations'
    ).some((o) => {
      const op = record(o, 'inspected operation');
      return (
        str(op.assetId, 'inspected operation asset id') === assetId &&
        list(op.transitions, 'inspected transitions').some(
          (t) =>
            str(record(t, 'inspected transition').opid, 'inspected opid') ===
            opid
        )
      );
    })
  );
  return carries ? assetId : undefined;
}

// ── consignment inspection and validation ──────────────────────────────────

const ASSIGNMENT_KINDS = [
  'Asset',
  'InflationRight',
  'LinkRight',
  'MintRight',
] as const;
const TRANSITION_TYPES = [
  'Inflate',
  'Transfer',
  'Burn',
  'Link',
  'Mint',
  'TransferInflation',
  'TransferLink',
  'Propagate',
] as const;
/** `CloseMethod`: rgb-lib-wasm 1.0.0-beta.9 writes rgb-lib's spelling. */
const CLOSE_METHODS = {
  OpretFirst: 'OpretFirst',
  TapretFirst: 'TapretFirst',
} as const;
const GLOBALS = [
  'IssuedSupply',
  'BurnedAsset',
  'BurnedInflation',
  'BurnReason',
  'LinkedToContract',
] as const;
const TRANSITION_METADATA = ['AllowedInflation', 'BeforeBlock'] as const;

/** One variant of an externally tagged enum: `{ Variant: inner }`. */
function tagged(value: unknown, field: string): [string, unknown] {
  const entries = Object.entries(record(value, field));
  if (entries.length !== 1) invalid(field);
  return entries[0]!;
}

/** `Option<T>` fields: present, or left out of the public object. */
function some<K extends string, T>(key: K, value: T | null) {
  return (value === null ? {} : { [key]: value }) as Partial<Record<K, T>>;
}

function decodeEvmContract(value: unknown): ConsignmentEvmContract {
  const v = record(value, 'EVM contract');
  return {
    chainId: big(v.chainId, 'EVM chain ID').toString(),
    address: str(v.address, 'EVM contract address'),
  };
}

function decodeBridgeLocation(value: unknown): ConsignmentBridgeLocation {
  const [variant, inner] = tagged(value, 'bridge location');
  if (variant !== 'Evm') rejected('Unknown rgb-lib-wasm bridge location');
  return { type: 'Evm', contract: decodeEvmContract(inner) };
}

function decodeRejectList(value: unknown): ConsignmentRejectList {
  const [variant, inner] = tagged(value, 'reject list');
  if (variant === 'Url')
    return { type: 'Url', url: str(inner, 'reject list URL') };
  if (variant === 'Evm')
    return { type: 'Evm', contract: decodeEvmContract(inner) };
  return rejected('Unknown rgb-lib-wasm reject list');
}

function decodeOutput(value: unknown): ConsignmentOutput {
  const v = record(value, 'inspected output');
  const txid = optStr(v.txid, 'output txid');
  const vout = absent(v.vout) ? null : int(v.vout, 'output vout', 'u32');
  const blinding = optBig(v.blinding, 'output blinding');
  const recipientId = optStr(v.recipientId, 'output recipient ID');
  const isTerminal = absent(v.isTerminal)
    ? null
    : bool(v.isTerminal, 'output isTerminal');
  return {
    ...some('txid', txid),
    ...some('vout', vout),
    ...some('blinding', blinding === null ? null : blinding.toString()),
    assignment: publicAssignment(decodeAssignment(v.assignment)),
    isConcealed: bool(v.isConcealed, 'output isConcealed'),
    ...some('recipientId', recipientId),
    ...some('isTerminal', isTerminal),
  };
}

function decodeInput(value: unknown): ConsignmentInput {
  const v = record(value, 'inspected input');
  const o = record(v.opout, 'opout');
  const vin = absent(v.vin) ? null : int(v.vin, 'input vin', 'u32');
  const assignment = optAssignment(v.assignment);
  return {
    opout: {
      opid: str(o.opid, 'opout opid'),
      assignmentType: known(
        str(o.assignmentType, 'opout assignment type'),
        ASSIGNMENT_KINDS,
        'opout assignment type'
      ),
      index: int(o.index, 'opout index', 'u16'),
    },
    ...some('vin', vin),
    ...some(
      'assignment',
      assignment === null ? null : publicAssignment(assignment)
    ),
  };
}

/** The variants that hold a `String`; the others hold a `u64`. */
const TEXT_VALUES: readonly string[] = ['BurnReason', 'LinkedToContract'];
/** The `u64` variants that are RGB amounts: `bigint`. `BeforeBlock` is not. */
const AMOUNT_VALUES: readonly string[] = [
  'IssuedSupply',
  'BurnedAsset',
  'BurnedInflation',
  'AllowedInflation',
] satisfies readonly ConsignmentAmountTag[];

/** `TransitionGlobal` and `TransitionMetadata`: `{ Variant: value }`. */
function decodeTaggedValue<T extends string>(
  value: unknown,
  variants: readonly T[],
  field: string
): ConsignmentTaggedValue<T> {
  const [variant, inner] = tagged(value, field);
  const type = known(variant, variants, field);
  const decoded = TEXT_VALUES.includes(type)
    ? str(inner, `${field} value`)
    : AMOUNT_VALUES.includes(type)
      ? big(inner, `${field} value`)
      : big(inner, `${field} value`).toString();
  return { type, value: decoded } as ConsignmentTaggedValue<T>;
}

function decodeTransition(value: unknown): ConsignmentTransition {
  const v = record(value, 'inspected transition');
  return {
    type: known(
      str(v.type, 'transition type'),
      TRANSITION_TYPES,
      'transition type'
    ),
    opid: str(v.opid, 'inspected opid'),
    inputs: list(v.inputs, 'transition inputs').map(decodeInput),
    outputs: list(v.outputs, 'transition outputs').map(decodeOutput),
    globals: list(v.globals, 'transition globals').map((g) =>
      decodeTaggedValue(g, GLOBALS, 'transition global')
    ),
    metadata: list(v.metadata, 'transition metadata').map((m) =>
      decodeTaggedValue(m, TRANSITION_METADATA, 'transition metadata')
    ),
  };
}

function closeMethod(value: unknown): ConsignmentWitness['closeMethod'] {
  const wire = str(value, 'close method');
  if (!Object.hasOwn(CLOSE_METHODS, wire))
    rejected('Unknown rgb-lib-wasm close method');
  return CLOSE_METHODS[wire as keyof typeof CLOSE_METHODS];
}

function decodeWitness(value: unknown): ConsignmentWitness {
  const v = record(value, 'inspected witness');
  return {
    txid: str(v.txid, 'witness txid'),
    closeMethod: closeMethod(v.closeMethod),
    commitmentHex: str(v.commitmentHex, 'commitment'),
    operations: list(v.operations, 'inspected operations').map((o) => {
      const op = record(o, 'inspected operation');
      return {
        assetId: str(op.assetId, 'inspected operation asset id'),
        committedTransitionCount: int(
          op.committedTransitionCount,
          'committed transition count',
          'u32'
        ),
        committedInputCount: int(
          op.committedInputCount,
          'committed input count',
          'u32'
        ),
        transitions: list(op.transitions, 'inspected transitions').map(
          decodeTransition
        ),
      };
    }),
  };
}

function decodeGenesis(value: unknown): ConsignmentGenesis {
  const v = record(value, 'genesis');
  const ticker = optStr(v.ticker, 'ticker');
  const details = optStr(v.details, 'details');
  const issued = optBig(v.issuedSupply, 'issued supply');
  const max = optBig(v.maxSupply, 'max supply');
  const from = optStr(v.linkedFromContract, 'linked from contract');
  return {
    chainNet: str(v.chainNet, 'chain net'),
    timestamp: toNumber(big(v.timestamp, 'timestamp', true), 'timestamp'),
    issuer: str(v.issuer, 'issuer'),
    name: str(v.name, 'asset name'),
    ...some('ticker', ticker),
    ...some('details', details),
    precision: int(v.precision, 'precision', 'u8'),
    ...some('issuedSupply', issued),
    ...some('maxSupply', max),
    ...some('linkedFromContract', from),
    ...some(
      'bridgeLocation',
      absent(v.bridgeLocation) ? null : decodeBridgeLocation(v.bridgeLocation)
    ),
    ...some(
      'rejectList',
      absent(v.rejectList) ? null : decodeRejectList(v.rejectList)
    ),
    media: list(v.media, 'genesis media').map((m) => {
      const x = record(m, 'genesis media');
      return {
        digest: str(x.digest, 'media digest'),
        mime: str(x.mime, 'media mime'),
      };
    }),
    outputs: list(v.outputs, 'genesis outputs').map(decodeOutput),
  };
}

/**
 * `inspectConsignment`: the public inspection. RGB amounts are `bigint`;
 * other u64 values (EVM chain IDs and blocks, blindings) are decimal strings.
 */
export function decodeConsignmentInspection(
  value: unknown
): ConsignmentInspection {
  const v = record(value, 'consignment inspection');
  return {
    consignmentId: str(v.consignmentId, 'consignment ID'),
    version: int(v.version, 'consignment version', 'u8'),
    isTransfer: bool(v.isTransfer, 'isTransfer'),
    assetId: str(v.assetId, 'inspected asset id'),
    assetSchema: known(
      str(v.assetSchema, 'asset schema'),
      ASSET_SCHEMAS,
      'asset schema'
    ),
    genesis: decodeGenesis(v.genesis),
    witnesses: list(v.witnesses, 'inspected witnesses').map(decodeWitness),
  };
}

/** `WitnessValidationStatus`: `{ mined: {…} }` or a unit variant. */
function decodeWitnessStatus(value: unknown): ConsignmentWitnessStatus {
  if (typeof value === 'string') {
    if (value === 'tentative' || value === 'ignored' || value === 'archived')
      return { type: value };
    return rejected('Unknown rgb-lib-wasm witness status');
  }
  const [variant, inner] = tagged(value, 'witness status');
  if (variant !== 'mined') rejected('Unknown rgb-lib-wasm witness status');
  const v = record(inner, 'mined witness');
  const blockHash = optStr(v.blockHash, 'witness block hash');
  return {
    type: 'mined',
    height: int(v.height, 'witness height', 'u32'),
    timestamp: toNumber(big(v.timestamp, 'witness timestamp'), 'timestamp'),
    ...some('blockHash', blockHash),
  };
}

/** `ValidationWarning`: `{ unsafeHistory }`, `{ invalidSpvProof }` or `{ other }`. */
function decodeValidationWarning(value: unknown): ConsignmentValidationWarning {
  const [variant, inner] = tagged(value, 'validation warning');
  const v = record(inner, 'validation warning');
  switch (variant) {
    case 'unsafeHistory':
      return {
        type: 'unsafeHistory',
        txids: list(v.txids, 'unsafe txids').map((t) => str(t, 'unsafe txid')),
      };
    case 'invalidSpvProof':
      return {
        type: 'invalidSpvProof',
        bundleId: str(v.bundleId, 'bundle ID'),
        txid: str(v.txid, 'SPV proof txid'),
      };
    case 'other':
      return { type: 'other', details: str(v.details, 'warning details') };
    default:
      return rejected('Unknown rgb-lib-wasm validation warning');
  }
}

/** `validateConsignment`: a valid consignment (an invalid one rejects). */
export function decodeConsignmentValidation(
  value: unknown
): ValidatedConsignment {
  const v = record(value, 'consignment validation');
  const safeHeight = absent(v.safeHeight)
    ? null
    : int(v.safeHeight, 'safe height', 'u32');
  const inspection = absent(v.inspection)
    ? null
    : decodeConsignmentInspection(v.inspection);
  return {
    valid: true,
    consignmentId: str(v.consignmentId, 'consignment ID'),
    isTransfer: bool(v.isTransfer, 'isTransfer'),
    assetId: str(v.assetId, 'validated asset id'),
    assetSchema: known(
      str(v.assetSchema, 'asset schema'),
      ASSET_SCHEMAS,
      'asset schema'
    ),
    ...some('safeHeight', safeHeight),
    witnesses: list(v.witnesses, 'validated witnesses').map((w) => {
      const x = record(w, 'validated witness');
      return {
        txid: str(x.txid, 'validated witness txid'),
        status: decodeWitnessStatus(x.status),
        fromConsignment: bool(x.fromConsignment, 'fromConsignment'),
      };
    }),
    warnings: list(v.warnings, 'validation warnings').map(
      decodeValidationWarning
    ),
    ...some('inspection', inspection),
  };
}

/** Standard base64 with padding, as the React Native bridge returns bytes. */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** `checkIndexerUrl`: an `IndexerProtocol` name, lowercased (`esplora`). */
export function decodeIndexerProtocol(value: unknown): string {
  return known(
    str(value, 'indexer protocol'),
    ['Esplora'],
    'indexer protocol'
  ).toLowerCase();
}

/** `getFeeEstimation`: an f64 in sat/vB. */
export function decodeFeeEstimate(value: unknown): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > Number.MAX_SAFE_INTEGER
  )
    rejected('Invalid fee estimation');
  return value;
}
/** A recommendation; explicit send inputs are never rounded. */
export function publicFeeEstimate(value: number) {
  return { feeRate: Math.ceil(value) };
}

// ── refresh ─────────────────────────────────────────────────────────────────

export interface RefreshFailure {
  /** `RGB_LIB_<Variant>`, as on React Native. */
  name: string;
  message: string;
}
export interface Refreshed {
  batchTransferIdx: number;
  updatedStatus: TransferStatus | null;
  failure: RefreshFailure | null;
}

/** `BitcoinNetwork` serde names (a unit-variant enum). */
const BITCOIN_NETWORKS = [
  'Mainnet',
  'Testnet',
  'Testnet4',
  'Signet',
  'SignetCustom',
  'Regtest',
] as const;

/** The Rust field types of the beta.9 `Error` variants, as text. */
const ERROR_FIELD = {
  'String': (v: unknown, f: string) => str(v, f),
  'Vec<String>': (v: unknown, f: string) =>
    `[${list(v, f)
      .map((item) => str(item, f))
      .join(', ')}]`,
  'BitcoinNetwork': (v: unknown, _f: string) =>
    known(str(v, 'refresh failure details'), BITCOIN_NETWORKS, 'network'),
  // An enum with unit variants only, serialized as its name.
  'AssetSchema': (v: unknown, _f: string) =>
    known(str(v, 'refresh failure details'), ASSET_SCHEMAS, 'asset schema'),
  'u64': (v: unknown, f: string) => big(v, f).toString(),
  'i32': (v: unknown, f: string) => String(int(v, f, 'i32')),
  'u16': (v: unknown, f: string) => String(int(v, f, 'u16')),
  'AssignmentsCollection': (v: unknown, f: string) => {
    const a = record(v, f);
    return `{fungible: ${big(a.fungible, f)}, non_fungible: ${bool(a.nonFungible, f)}, inflation: ${big(a.inflation, f)}, link: ${bool(a.link, f)}, mint: ${big(a.mint, f)}}`;
  },
} as const;

/** For tests: every field type the generated variants use is handled. */
export const ERROR_FIELD_TYPES: readonly string[] = Object.keys(ERROR_FIELD);

/**
 * A failure: a JS `Error` whose `code` is the variant and whose other
 * properties are its fields in camelCase. The variant must be one of beta.9.
 * The message is the one of the earlier runtimes: the variant, then for a
 * struct variant its fields by their Rust names, in Rust order, exact.
 * Fields a struct variant does not have are ignored; a unit variant with
 * fields is malformed.
 */
function decodeFailure(value: unknown): RefreshFailure {
  if (value === null || typeof value !== 'object') invalid('refresh failure');
  const v = value as Record<string, unknown>;
  const variant = str(v.code, 'refresh failure');
  if (!Object.hasOwn(RGB_LIB_ERROR_VARIANTS, variant))
    rejected('Unknown rgb-lib-wasm refresh failure');
  const known = RGB_LIB_ERROR_VARIANTS[variant] ?? null;
  // A unit variant has no fields: any other property is a malformed failure.
  if (known === null && Object.keys(v).some((k) => !ERROR_KEYS.includes(k)))
    invalid('refresh failure');
  let message = variant;
  if (known !== null) {
    const details = Object.entries(known).map(([name, type]) => {
      const text = ERROR_FIELD[type as keyof typeof ERROR_FIELD];
      if (!text) invalid('refresh failure fields');
      return `${name}: ${text(v[camel(name)], 'refresh failure details')}`;
    });
    message = `${variant} (${details.join(', ')})`;
  }
  return { name: `RGB_LIB_${variant}`, message };
}

/** `RefreshResult`: `HashMap<i32, RefreshedTransfer>`, a Map with number keys. */
export function decodeRefresh(value: unknown): Refreshed[] {
  if (!(value instanceof Map)) invalid('refresh result');
  return [...value.entries()].map(([key, item]) => {
    const batchTransferIdx = int(key, 'batch transfer idx', 'i32');
    const v = record(item, 'refreshed transfer');
    const status = optStr(v.updatedStatus, 'updated status');
    const failure = absent(v.failure) ? null : decodeFailure(v.failure);
    return {
      batchTransferIdx,
      updatedStatus:
        status === null
          ? null
          : known(status, TRANSFER_STATUSES, 'transfer status'),
      failure,
    };
  });
}
export function publicRefresh(value: Refreshed[]): RefreshTransfersResult {
  return {
    transfers: Object.fromEntries(
      value.map((item) => [
        item.batchTransferIdx,
        {
          updatedStatus: item.updatedStatus ?? undefined,
          failure: item.failure ?? undefined,
        },
      ])
    ),
  };
}
