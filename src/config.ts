// Config: the options of RgbLibWeb, their defaults per network and their
// checks (INVALID_CONFIG, UNSUPPORTED_CAPABILITY), before anything opens. Also
// `integer()`, the bound check `operations.ts` uses for its params.
// rgb-lib-wasm is built with Esplora only: Electrum and bitcoind indexers are
// rejected. Ported from `@utexo/rgb-sdk-rn` (`rgb-lib/config.ts`,
// `network-endpoints.ts`).

import {
  DEFAULT_INDEXER_URLS as CORE_DEFAULT_INDEXER_URLS,
  DEFAULT_TRANSPORT_ENDPOINTS as CORE_DEFAULT_TRANSPORT_ENDPOINTS,
} from '@utexo/rgb-sdk-core';
import type {
  DefaultEndpointNetwork,
  Network,
  VssBackupConfig,
} from '@utexo/rgb-sdk-core';
import { RgbLibWebError, unsupported } from './errors.js';
import type { RgbLibWebKeys } from './keys.js';
import type { RgbLibWasmRuntime } from './runtime/types.js';

/**
 * The wallet's script type: `taproot` (BIP86, P2TR) or `segwit-v0` (BIP84,
 * P2WPKH). The same values as on React Native.
 */
export type RgbLibWebWitnessVersion = 'taproot' | 'segwit-v0';

/** Settings fixed for the wallet's lifetime. */
export interface RgbLibWebOptions {
  network: Network;
  /**
   * The IndexedDB snapshot key is `<dataDir>/<masterFingerprint>`.
   * Use separate directories for different networks. Default `':memory:'`, which is
   * only a prefix here: the state is still saved to IndexedDB and restored
   * on the next `init()` with the same keys.
   */
  dataDir?: string;
  /**
   * Default `taproot`. Part of the wallet ID; the wallet stores it, so opening
   * a stored wallet with another one is refused (`WalletSettingMismatch`).
   */
  witnessVersion?: RgbLibWebWitnessVersion;
  maxAllocationsPerUtxo?: number;
  /**
   * Reuse the wallet's first vanilla (bitcoin) address: rgb-lib-wasm's
   * `addressReuseVanilla`. With `true`, `getAddress()` always returns that
   * address and the bitcoin change of the wallet's transactions goes to it,
   * so **all the wallet's bitcoin activity is linkable on-chain**; with
   * `false` every `getAddress()` gives a new address.
   *
   * Fixed when the wallet is created: rgb-lib stores it with the wallet and
   * in its backups (core `AddressReuseOptions`).
   * - **Left out:** the stored value of the wallet, or of the backup being
   *   restored (file or VSS). A new wallet gets `false`, as in rgb-lib-wasm
   *   and on React Native. So a wallet created by 1.0.0-beta.20 (default
   *   `true`) opens unchanged.
   * - **Given:** checked strictly. Another value than the stored one rejects
   *   with `WALLET_SETTING_MISMATCH` (`RgbLibWebSettingMismatchError`:
   *   `setting: 'reuseAddresses'`, `expected`, `provided`) before the wallet
   *   opens or a restore replaces anything.
   *
   * Colored addresses: see `reuseColoredAddresses`.
   */
  reuseAddresses?: boolean;
  /**
   * Reuse the wallet's first colored address for the colored outputs rgb-lib
   * picks: rgb-lib-wasm's `addressReuseColoredAuto`. These are the UTXOs of
   * `createUtxos` and the change of RGB operations; the new supply of an
   * inflation and a witness receive without an address still get new
   * addresses. With `true`, **those outputs are linkable on-chain**.
   * Engine-only (React Native and WDK have no such option).
   *
   * Left out, given: as `reuseAddresses` (a new wallet gets `false`).
   */
  reuseColoredAddresses?: boolean;
  /**
   * rgb-lib's `allowRecklessSchemas`, default `false`. rgb-lib refuses to
   * open a mainnet wallet that supports IFA or BFA unless it is `true`. With
   * `false`, a mainnet wallet opens with NIA, UDA and CFA, and the IFA and BFA
   * operations reject with `UNSUPPORTED_CAPABILITY`. With `true`, it opens
   * with every schema and rgb-lib logs a warning. Other networks always have
   * every schema.
   */
  allowRecklessSchemas?: boolean;
  /**
   * Where `init()` loads `rgb_lib_wasm_bindings_bg.wasm` from when no runtime
   * is passed. Default: next to the `@utexo/rgb-lib-wasm` JS file, as the
   * app's bundler places it. One page loads the WASM once, from one URL.
   */
  wasmUrl?: string | URL;
  /**
   * VSS (cloud) backup server. Default: UTEXO's dev server
   * (`DEFAULT_VSS_SERVER_URL`), mainnet included, until there is a production
   * one; do not keep your only backup there. On regtest and signet_custom VSS
   * is off unless this or `vss` is set; `null` turns VSS off. The identity is
   * derived from the mnemonic on `init()`: store
   * `wallet_<masterFingerprint>_<network>_<witnessVersion>_web`, signing key
   * HMAC-SHA256("utexo-vss-signing-key-v1", BIP-39 seed), as in
   * wdk-wallet-rgb. Backups made with earlier identities are not read. A
   * watch-only wallet has no mnemonic, so it gets VSS only with `vss`.
   */
  vssUrl?: string | null;
  /** An explicit VSS identity instead of the derived one; not with `vssUrl`. */
  vss?: VssBackupConfig;
}

/** Mint lock bounds in blocks; `min` must not exceed `max`. */
export interface RgbLibWebMintLockBlocks {
  min: number;
  max: number;
}

export type RgbLibWebIndexer = { type: 'esplora'; url: string };

type RgbLibWebOnlineConfig = {
  /** Defaults to the SDK proxy of the network (protocol 1.0). */
  proxyEndpoint?: string;
  /** EVM JSON-RPC endpoints for BFA mint locks, keyed by EVM chain ID (decimal). */
  evmRpcUrls?: Readonly<Record<string, string>>;
  /** Mint lock window per EVM chain; a chain without one uses the default. */
  evmMintLockBlocks?: Readonly<Record<string, RgbLibWebMintLockBlocks>>;
  proxyAuthKeys?: Readonly<Record<string, string>>;
};

/**
 * Connection settings of `unlock(params)` / `goOnline(params)`. Omit both
 * `indexer` and `indexerUrl` to use the network's default Esplora server.
 */
export type RgbLibWebUnlockParams = RgbLibWebOnlineConfig &
  (
    | { indexer: RgbLibWebIndexer; indexerUrl?: never }
    | { indexerUrl?: string; indexer?: never }
  );

/**
 * Wallet settings plus the connection settings used when the wallet connects
 * without explicit parameters. Stored only: construction makes no network call.
 */
export type RgbLibWebParams = RgbLibWebOptions & RgbLibWebUnlockParams;

/**
 * Everything `new RgbLibWeb(config)` and `RgbLibWeb.create(config)` take: the
 * wallet settings, the default connection settings, the wallet keys and,
 * optionally, a runtime.
 *
 * Keys come as `mnemonic` (a string) or as `keys` (every form of
 * {@link RgbLibWebKeys}: a mnemonic reader, `{ getMnemonic }`, or public keys
 * for a watch-only wallet). Pass exactly one of them.
 */
export type RgbLibWebConfig = RgbLibWebParams &
  (
    | { mnemonic: string; keys?: never }
    | { keys: RgbLibWebKeys; mnemonic?: never }
  ) &
  (
    | {
        /**
         * An initialized `@utexo/rgb-lib-wasm` module, or a test double.
         * Omit it and `init()` loads the module itself, from `wasmUrl` if set.
         */
        runtime: RgbLibWasmRuntime;
        wasmUrl?: never;
      }
    | { runtime?: never }
  );

/** Splits the config into what the backend takes; validates the key fields only. */
export function splitConfig(config: RgbLibWebConfig): {
  params: RgbLibWebParams;
  keys: RgbLibWebKeys;
  runtime: RgbLibWasmRuntime | undefined;
} {
  if (!config || typeof config !== 'object') {
    invalidConfig('RgbLibWeb needs a config object');
  }
  const { mnemonic, keys, runtime, ...params } = config as RgbLibWebParams & {
    mnemonic?: unknown;
    keys?: unknown;
    runtime?: RgbLibWasmRuntime;
  };
  if ((mnemonic === undefined) === (keys === undefined)) {
    invalidConfig('Pass exactly one of mnemonic or keys');
  }
  if (mnemonic !== undefined && typeof mnemonic !== 'string') {
    invalidConfig(
      'mnemonic must be a string; use keys for a reader or public keys'
    );
  }
  return {
    params,
    keys: (mnemonic ?? keys) as RgbLibWebKeys,
    runtime,
  };
}

export interface ResolvedRgbLibWebConfig {
  indexer: RgbLibWebIndexer;
  proxyEndpoint: string;
  evmRpcUrls: Readonly<Record<string, string>>;
  evmMintLockBlocks: Readonly<Record<string, RgbLibWebMintLockBlocks>>;
  proxyAuthKeys: Readonly<Record<string, string>>;
}

export const DEFAULT_EVM_MINT_LOCK_BLOCKS: Readonly<RgbLibWebMintLockBlocks> =
  Object.freeze({ min: 1200, max: 28800 });

/**
 * Core's default indexers, with Esplora where core's is Electrum (only
 * Esplora, over HTTP, works in the browser): UTEXO's on mainnet, and on
 * signet, which UTEXO serves over Electrum only, mempool.space's public one.
 * It answers no CORS preflight (OPTIONS is 404), but rgb-lib-wasm needs none:
 * esplora-client sends GETs without headers and broadcasts the hex as a
 * text/plain POST, both simple requests.
 */
const SDK_INDEXER_URLS: Readonly<Record<DefaultEndpointNetwork, string>> =
  Object.freeze({
    ...CORE_DEFAULT_INDEXER_URLS,
    mainnet: 'https://esplora-01.mint.utexo.com',
    utexo: 'https://dev.esplora-01.mint.utexo.com',
    signet: 'https://mempool.space/signet/api',
  });
const SDK_TRANSPORT_ENDPOINTS: Readonly<
  Record<DefaultEndpointNetwork, string>
> = Object.freeze({
  ...CORE_DEFAULT_TRANSPORT_ENDPOINTS,
  mainnet: 'rpcs://rgb-proxy.utexo.com/json-rpc',
  utexo: 'rpcs://dev.rgb-proxy.utexo.com/json-rpc',
  signet: 'rpcs://sandbox.rgb-proxy.utexo.com/json-rpc',
});

function networkDefaults(network: string) {
  if (!Object.prototype.hasOwnProperty.call(SDK_INDEXER_URLS, network))
    return undefined;
  const indexerUrl = SDK_INDEXER_URLS[network as DefaultEndpointNetwork];
  return {
    // An Electrum default would not work in the browser.
    indexerUrl: /^https?:\/\//.test(indexerUrl) ? indexerUrl : undefined,
    proxyEndpoint: SDK_TRANSPORT_ENDPOINTS[network as DefaultEndpointNetwork],
  };
}

const CONNECTION_KEYS = [
  'indexer',
  'indexerUrl',
  'proxyEndpoint',
  'evmRpcUrls',
  'evmMintLockBlocks',
  'proxyAuthKeys',
] as const;

/** Splits constructor params; `connection` is undefined when none is set. */
export function splitWalletParams(params: RgbLibWebParams): {
  options: RgbLibWebOptions;
  connection?: RgbLibWebUnlockParams;
} {
  const options: Record<string, unknown> = { ...params };
  const connection: Record<string, unknown> = {};
  for (const key of CONNECTION_KEYS) {
    if (options[key] !== undefined) connection[key] = options[key];
    delete options[key];
  }
  return {
    options: options as unknown as RgbLibWebOptions,
    connection: Object.keys(connection).length
      ? (connection as RgbLibWebUnlockParams)
      : undefined,
  };
}

export const NETWORKS: readonly string[] = [
  'mainnet',
  'testnet',
  'testnet4',
  'regtest',
  'signet',
  'signet_custom',
  'utexo',
];

export function invalidConfig(message: string): never {
  throw new RgbLibWebError('INVALID_CONFIG', message);
}

export function integer(
  value: number,
  field: string,
  min: number,
  max: number
) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    invalidConfig(`${field} must be an integer between ${min} and ${max}`);
  }
  return value;
}

export function validateWalletParams(params: RgbLibWebParams) {
  if (!params || typeof params !== 'object')
    invalidConfig('RgbLibWeb needs a params object');
  if (!NETWORKS.includes(params.network)) invalidConfig('Unsupported network');
  if (
    params.dataDir !== undefined &&
    (typeof params.dataDir !== 'string' ||
      params.dataDir.length === 0 ||
      params.dataDir.includes('\0'))
  ) {
    invalidConfig('dataDir must be a non-empty string');
  }
  if (
    params.witnessVersion !== undefined &&
    !['taproot', 'segwit-v0'].includes(params.witnessVersion)
  ) {
    invalidConfig('Unsupported witnessVersion');
  }
  integer(
    params.maxAllocationsPerUtxo ?? 5,
    'maxAllocationsPerUtxo',
    1,
    0xffffffff
  );
  if (
    params.reuseAddresses !== undefined &&
    typeof params.reuseAddresses !== 'boolean'
  ) {
    invalidConfig('reuseAddresses must be a boolean');
  }
  if (
    params.reuseColoredAddresses !== undefined &&
    typeof params.reuseColoredAddresses !== 'boolean'
  ) {
    invalidConfig('reuseColoredAddresses must be a boolean');
  }
  if (
    params.allowRecklessSchemas !== undefined &&
    typeof params.allowRecklessSchemas !== 'boolean'
  ) {
    invalidConfig('allowRecklessSchemas must be a boolean');
  }
  if (
    params.wasmUrl !== undefined &&
    !(
      (typeof params.wasmUrl === 'string' && params.wasmUrl.length > 0) ||
      (typeof URL === 'function' && params.wasmUrl instanceof URL)
    )
  ) {
    invalidConfig('wasmUrl must be a non-empty string or a URL');
  }
  resolveVss(params);
}

/**
 * Default VSS server, instead of rgb-sdk-core's, which does not resolve. It is
 * UTEXO's dev server on every network with a default, mainnet included, until
 * there is a production one (as on React Native).
 */
export const DEFAULT_VSS_SERVER_URL =
  'https://dev.vss-server.mint.utexo.com/vss';

/** How the wallet gets its VSS identity; resolved once, before init(). */
export type VssSetting =
  /** `reason` goes into the error of a VSS call on a wallet with VSS off. */
  | {
      kind: 'off';
      reason:
        | 'vssUrl: null'
        | 'regtest without vssUrl'
        | 'signet_custom without vssUrl';
    }
  | { kind: 'derived'; serverUrl: string }
  | { kind: 'explicit'; config: Readonly<VssBackupConfig> };

/**
 * Checks the VSS options. Messages never contain the signing key: it is a
 * secret and is named only by its field.
 */
export function resolveVss(params: RgbLibWebOptions): VssSetting {
  const { vssUrl, vss } = params;
  if (vss !== undefined && vssUrl !== undefined)
    invalidConfig('Pass either vss or vssUrl, not both');
  if (vss !== undefined) {
    if (!vss || typeof vss !== 'object')
      invalidConfig('vss must be { serverUrl, storeId, signingKey }');
    url(vss.serverUrl, ['https://', 'http://'], 'vss.serverUrl');
    if (typeof vss.storeId !== 'string' || vss.storeId.length === 0)
      invalidConfig('vss.storeId must be a non-empty string');
    if (
      typeof vss.signingKey !== 'string' ||
      !/^[0-9a-fA-F]{64}$/.test(vss.signingKey)
    )
      invalidConfig('vss.signingKey must be 64 hex characters (32 bytes)');
    return {
      kind: 'explicit',
      config: Object.freeze({
        serverUrl: vss.serverUrl,
        storeId: vss.storeId,
        signingKey: vss.signingKey,
      }),
    };
  }
  if (vssUrl === null) return { kind: 'off', reason: 'vssUrl: null' };
  if (vssUrl === undefined)
    // A regtest or custom signet wallet would upload to the shared default
    // server: off unless the app names a server.
    return params.network === 'regtest' || params.network === 'signet_custom'
      ? { kind: 'off', reason: `${params.network} without vssUrl` }
      : { kind: 'derived', serverUrl: DEFAULT_VSS_SERVER_URL };
  return {
    kind: 'derived',
    serverUrl: url(vssUrl, ['https://', 'http://'], 'vssUrl'),
  };
}

function url(value: string, protocols: readonly string[], field: string) {
  if (
    typeof value !== 'string' ||
    !protocols.some((p) => value.startsWith(p))
  ) {
    invalidConfig(`${field} has an unsupported URL scheme`);
  }
  const parsed =
    /^[a-z]+:\/\/(?:[^/@\s?#\\]+@)?(\[[0-9a-fA-F:.]+\]|[^:/@\s?#\\]+)(?::(\d{1,5}))?(?:[/?][^\s#\\]*)?$/.exec(
      value
    );
  if (
    !parsed ||
    (parsed[2] !== undefined &&
      (Number(parsed[2]) < 1 || Number(parsed[2]) > 65535))
  ) {
    invalidConfig(`Invalid ${field}`);
  }
  return value;
}

export function proxyEndpoint(value: string) {
  url(value, ['https://', 'http://', 'rpcs://', 'rpc://'], 'proxyEndpoint');
  return value.replace(/^https:/, 'rpcs:').replace(/^http:/, 'rpc:');
}

/**
 * The Esplora indexer of `indexer` or `indexerUrl`; with `network`, a missing
 * one falls back to the network default. Electrum and bitcoind are
 * UNSUPPORTED_CAPABILITY, a missing one INVALID_CONFIG.
 */
export function resolveIndexer(
  params: { indexer?: { type: string; url: string }; indexerUrl?: string },
  network: string | undefined,
  operation: string
): RgbLibWebIndexer {
  const defaults = network === undefined ? undefined : networkDefaults(network);
  let indexer: { type: string; url: string } | undefined = params.indexer;
  if (!indexer) {
    const endpoint = params.indexerUrl ?? defaults?.indexerUrl;
    if (!endpoint) invalidConfig('An Esplora indexer is required');
    if (typeof endpoint !== 'string')
      invalidConfig('indexerUrl must be a string');
    indexer = {
      type: /^(ssl|tcp):\/\//.test(endpoint) ? 'electrum' : 'esplora',
      url: endpoint,
    };
  }
  if (indexer.type === 'electrum' || indexer.type === 'bitcoind') {
    throw unsupported(
      operation,
      `the ${indexer.type} indexer is not available in the browser; use an Esplora URL`
    );
  }
  if (indexer.type !== 'esplora') invalidConfig('Unsupported indexer type');
  url(indexer.url, ['https://', 'http://'], 'indexer');
  return { type: 'esplora', url: indexer.url };
}

/** One `evmRpcUrls` entry: a positive u64 decimal chain ID and an HTTP(S) URL. */
export function evmRpcUrl(chainId: string, endpoint: unknown): string {
  if (
    !/^[1-9]\d{0,19}$/.test(chainId) ||
    BigInt(chainId) > 0xffffffffffffffffn
  ) {
    invalidConfig('EVM chain IDs must be positive u64 decimal strings');
  }
  return url(endpoint as string, ['https://', 'http://'], 'EVM RPC');
}

/**
 * Validates online parameters. With `network`, a missing indexer or proxy
 * falls back to the network defaults.
 */
export function resolveConfig(
  params: RgbLibWebUnlockParams,
  network?: string,
  operation = 'unlock'
): ResolvedRgbLibWebConfig {
  if (
    !params ||
    typeof params !== 'object' ||
    (params.indexer !== undefined && params.indexerUrl !== undefined)
  ) {
    invalidConfig('Provide either indexer or indexerUrl');
  }
  const defaults = network === undefined ? undefined : networkDefaults(network);
  const indexer = resolveIndexer(params, network, operation);
  const requestedProxy = params.proxyEndpoint ?? defaults?.proxyEndpoint;
  if (!requestedProxy) invalidConfig('A proxy endpoint is required');
  const proxy = proxyEndpoint(requestedProxy);
  const evmRpcUrls: Record<string, string> = {};
  const evmMintLockBlocks: Record<string, RgbLibWebMintLockBlocks> = {};
  for (const [chainId, endpoint] of Object.entries(params.evmRpcUrls ?? {})) {
    evmRpcUrl(chainId, endpoint);
    evmRpcUrls[chainId] = endpoint;
    const bounds =
      params.evmMintLockBlocks?.[chainId] ?? DEFAULT_EVM_MINT_LOCK_BLOCKS;
    if (!bounds || typeof bounds !== 'object') {
      invalidConfig(`EVM chain ${chainId}: mint lock bounds need min and max`);
    }
    const min = integer(
      bounds.min,
      `EVM chain ${chainId}: min mint lock blocks`,
      0,
      Number.MAX_SAFE_INTEGER
    );
    const max = integer(
      bounds.max,
      `EVM chain ${chainId}: max mint lock blocks`,
      0,
      Number.MAX_SAFE_INTEGER
    );
    if (min > max) {
      invalidConfig(
        `EVM chain ${chainId}: min mint lock blocks exceed max mint lock blocks`
      );
    }
    evmMintLockBlocks[chainId] = { min, max };
  }
  for (const chainId of Object.keys(params.evmMintLockBlocks ?? {})) {
    if (!Object.prototype.hasOwnProperty.call(evmRpcUrls, chainId)) {
      invalidConfig(
        `EVM chain ${chainId}: mint lock bounds need a matching evmRpcUrls entry`
      );
    }
  }
  const proxyAuthKeys: Record<string, string> = {};
  for (const [endpoint, key] of Object.entries(params.proxyAuthKeys ?? {})) {
    const normalized = proxyEndpoint(endpoint);
    if (typeof key !== 'string' || !/^[a-fA-F0-9]{64}$/.test(key)) {
      invalidConfig('Proxy authentication keys must be 32-byte hex strings');
    }
    if (proxyAuthKeys[normalized] && proxyAuthKeys[normalized] !== key) {
      invalidConfig('Conflicting proxy authentication keys');
    }
    proxyAuthKeys[normalized] = key;
  }
  return {
    indexer,
    proxyEndpoint: proxy,
    evmRpcUrls,
    evmMintLockBlocks,
    proxyAuthKeys,
  };
}

export function configEquals(
  a: ResolvedRgbLibWebConfig,
  b: ResolvedRgbLibWebConfig
) {
  const entries = (value: object) =>
    JSON.stringify(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([x], [y]) => x.localeCompare(y))
    );
  return (
    a.indexer.url === b.indexer.url &&
    a.proxyEndpoint === b.proxyEndpoint &&
    entries(a.evmRpcUrls) === entries(b.evmRpcUrls) &&
    entries(a.evmMintLockBlocks) === entries(b.evmMintLockBlocks) &&
    entries(a.proxyAuthKeys) === entries(b.proxyAuthKeys)
  );
}
