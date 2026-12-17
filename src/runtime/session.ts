/**
 * One open rgb-lib-wasm wallet: a thin wrapper that opens and closes it,
 * holds the online handle, syncs, signs and flushes (ADR-0002 step 4). It
 * takes and returns WASM values; the operations (`operations.ts`) build the
 * arguments and decode the results. Calls must be serialized by the caller:
 * the WASM wallet panics on overlapping calls. Nothing here enqueues work.
 *
 * Called by: `backend.ts` (open, connect, close) and `operations.ts` (the
 * wallet calls). Depends on: `types.ts`, `codec.ts` (scalars), `config.ts`,
 * `keys.ts`, `errors.ts`.
 */
import { logger } from '@utexo/rgb-sdk-core';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { Network } from '@utexo/rgb-sdk-core';
import type {
  ResolvedRgbLibWebConfig,
  RgbLibWebWitnessVersion,
} from '../config.js';
import { record, str } from './codec.js';
import { RgbLibWebError, wasmSettingMismatch } from '../errors.js';
import type { AddressReuseOption } from '../errors.js';
import type { RgbLibWebPublicKeys } from '../keys.js';
import { recoverStash, snapshotKey } from './snapshots.js';
import { acquireWalletLock, walletLockName } from './lock.js';
import type { WalletLease } from './lock.js';
import type { RgbLibWasmRuntime, RgbLibWasmWallet } from './types.js';

/**
 * rgb-lib-wasm's `BitcoinNetwork` serde names, which every runtime call that
 * takes a network reads exactly. `utexo` is a signet.
 */
export const WASM_NETWORKS: Readonly<Record<Network, string>> = {
  mainnet: 'Mainnet',
  testnet: 'Testnet',
  testnet4: 'Testnet4',
  signet: 'Signet',
  signet_custom: 'SignetCustom',
  utexo: 'Signet',
  regtest: 'Regtest',
};

/** The network names the React Native bridge uses, also in the wallet ID. */
const BRIDGE_NETWORKS: Readonly<Record<Network, string>> = {
  mainnet: 'mainnet',
  testnet: 'testnet',
  testnet4: 'testnet4',
  signet: 'signet',
  signet_custom: 'signet_custom',
  utexo: 'signet',
  regtest: 'regtest',
};

/** rgb-lib's `WitnessVersion` serde names, by the React Native option values. */
const WITNESS_VERSIONS: Readonly<Record<RgbLibWebWitnessVersion, string>> = {
  'taproot': 'Taproot',
  'segwit-v0': 'SegWitV0',
};

/**
 * What `goOnline` passes besides the connection, as on React Native: the
 * vanilla addresses a FastSync checks before the last used one, and how long
 * the script of a failed witness receive stays watched (one day).
 */
const VANILLA_SYNC_LOOKBACK = 20;
const FAILED_WITNESS_RECEIVE_GRACE_SECS = 86400;

/** Every schema this rgb-lib has; it rejects an empty list. */
const ALL_SCHEMAS = ['Nia', 'Uda', 'Cfa', 'Ifa', 'Bfa'] as const;
/** The schemas rgb-lib allows on mainnet without `allowRecklessSchemas`. */
const MAINNET_SCHEMAS = ['Nia', 'Uda', 'Cfa'] as const;

/**
 * The schemas a wallet opens with: rgb-lib refuses a mainnet wallet that
 * supports IFA or BFA unless `allowRecklessSchemas` is set, so without it a
 * mainnet wallet gets the mainnet schemas only.
 */
export function supportedSchemas(
  network: Network,
  allowRecklessSchemas: boolean
): readonly string[] {
  return network === 'mainnet' && !allowRecklessSchemas
    ? MAINNET_SCHEMAS
    : ALL_SCHEMAS;
}

export interface SessionOptions {
  network: Network;
  dataDir: string;
  witnessVersion: RgbLibWebWitnessVersion;
  maxAllocationsPerUtxo: number;
  allowRecklessSchemas: boolean;
  /**
   * `addressReuseVanilla`; fixed when the wallet is created. `undefined`:
   * the stored value, `false` for a new wallet (core `AddressReuseOptions`).
   */
  reuseAddresses: boolean | undefined;
  /** `addressReuseColoredAuto`; as `reuseAddresses`. */
  reuseColoredAddresses: boolean | undefined;
}

/** The address reuse settings a wallet was opened with. */
export type AddressReuse = Record<AddressReuseOption, boolean>;

/**
 * A `WalletSettingMismatch` for an address reuse setting the caller left
 * out (`given[option] === undefined`): the stored value to adopt. Anything
 * else, including a value the caller gave, is not adoptable.
 */
export function adoptableSetting(
  error: unknown,
  given: Partial<Record<AddressReuseOption, boolean | undefined>>
): { option: AddressReuseOption; value: boolean } | undefined {
  const mismatch = wasmSettingMismatch(error);
  if (!mismatch) return undefined;
  const option = mismatch.setting;
  if (option !== 'reuseAddresses' && option !== 'reuseColoredAddresses')
    return undefined;
  if (given[option] !== undefined) return undefined;
  if (mismatch.expected !== 'true' && mismatch.expected !== 'false')
    return undefined;
  return { option, value: mismatch.expected === 'true' };
}

/**
 * Where and as what a wallet lives, shared by `WasmSession.open()` and the
 * file restore (`RgbLibWeb.restoreBackup()`), so a restore writes exactly
 * where `create()` looks:
 *
 * - `keys`: derived from the mnemonic (given public keys must match them),
 *   or the given public keys of a watch-only wallet;
 * - `dataDir` and `keys.masterFingerprint`: rgb-lib-wasm keeps the snapshot
 *   under `<dataDir>/<masterFingerprint>`;
 * - The Web Lock protects the snapshot. Only the SDK state adds the network.
 */
export interface WalletProfile {
  readonly keys: RgbLibWebPublicKeys;
  readonly dataDir: string;
  readonly wasmNetwork: string;
  readonly bridgeNetwork: string;
  /** rgb-lib's name: `Taproot` or `SegWitV0`. */
  readonly witnessVersion: string;
  /** `addressReuseVanilla` as given; `undefined` adopts the stored value. */
  readonly reuseAddresses: boolean | undefined;
  /** `addressReuseColoredAuto` as given; `undefined` adopts the stored value. */
  readonly reuseColoredAddresses: boolean | undefined;
  readonly lockName: string;
  /** rgb-lib-wasm's IndexedDB key of the wallet (`snapshots.ts`). */
  readonly snapshotKey: string;
  readonly stateKey: string;
}

export function walletProfile(
  runtime: RgbLibWasmRuntime,
  options: SessionOptions,
  mnemonic: string | null,
  given: Readonly<RgbLibWebPublicKeys> | undefined
): WalletProfile {
  const bridgeNetwork = BRIDGE_NETWORKS[options.network];
  const wasmNetwork = WASM_NETWORKS[options.network];
  const witnessVersion = WITNESS_VERSIONS[options.witnessVersion];
  let keys: RgbLibWebPublicKeys | undefined;
  if (mnemonic !== null) {
    const derived = record(
      runtime.restoreKeys(wasmNetwork, mnemonic, witnessVersion),
      'keys'
    );
    keys = {
      accountXpubVanilla: str(derived.accountXpubVanilla, 'vanilla xpub'),
      accountXpubColored: str(derived.accountXpubColored, 'colored xpub'),
      masterFingerprint: str(derived.masterFingerprint, 'fingerprint'),
    };
    if (
      given &&
      (given.accountXpubVanilla !== keys.accountXpubVanilla ||
        given.accountXpubColored !== keys.accountXpubColored ||
        given.masterFingerprint.toLowerCase() !==
          keys.masterFingerprint.toLowerCase())
    )
      throw new RgbLibWebError(
        'INVALID_CONFIG',
        'The public keys do not match the mnemonic'
      );
  } else {
    keys = given ? { ...given } : undefined;
  }
  if (!keys)
    throw new RgbLibWebError(
      'INVALID_CONFIG',
      'A mnemonic or public keys are required'
    );
  const snapshot = snapshotKey(
    options.dataDir,
    keys.masterFingerprint.toLowerCase()
  );
  return {
    keys,
    dataDir: options.dataDir,
    wasmNetwork,
    bridgeNetwork,
    witnessVersion,
    reuseAddresses: options.reuseAddresses,
    reuseColoredAddresses: options.reuseColoredAddresses,
    lockName: walletLockName(snapshot),
    snapshotKey: snapshotKey(options.dataDir, keys.masterFingerprint),
    stateKey: `${snapshot}/${bridgeNetwork}`,
  };
}

// ── session ─────────────────────────────────────────────────────────────────

export class WasmSession {
  private online?: unknown;
  /**
   * The `AbortSignal` of the call running now, set by the backend around
   * each queued task (tasks never overlap). The long runtime calls take it.
   */
  signal: AbortSignal | undefined;
  /** Aborts done in memory whose save failed, by txid; a retry only saves. */
  readonly unsavedAborts = new Set<string>();

  private constructor(
    private readonly runtime: RgbLibWasmRuntime,
    /** The WASM wallet; operations call it directly. */
    readonly wallet: RgbLibWasmWallet,
    /** The wallet's network as the runtime names it (`Regtest`, …). */
    readonly wasmNetwork: string,
    readonly identity: { id: string; network: string },
    /** Names the VSS store (`wallet_<masterFingerprint>_…`). */
    readonly masterFingerprint: string,
    /** The Web Lock on this wallet's snapshot; released on close. */
    private readonly release: WalletLease,
    /** Key of the SDK's own state of this wallet (`WalletProfile.stateKey`). */
    readonly stateKey: string,
    /** rgb-lib-wasm's IndexedDB key of this wallet (`WalletProfile.snapshotKey`). */
    readonly snapshotKey: string,
    /** The address reuse settings the wallet opened with (given or stored). */
    readonly reuse: AddressReuse
  ) {}

  /**
   * Derives the public keys from the mnemonic (checking given ones against
   * them) or opens watch-only from public keys, then opens the wallet and
   * restores its IndexedDB state. The wallet's Web Lock is taken first:
   * `WALLET_STORAGE_IN_USE` when it is already open elsewhere; or pass the
   * `lease` of a session `detach()` freed, which this one then holds.
   *
   * An address reuse setting left out (`undefined`) is the stored one: the
   * wallet opens with `false` and, on rgb-lib's `WalletSettingMismatch` for
   * that setting, again with the stored value (`expected`). rgb-lib-wasm
   * checks the stored settings before it writes anything, so a refused open
   * leaves nothing behind. A given value is checked strictly.
   */
  static async open(
    runtime: RgbLibWasmRuntime,
    options: SessionOptions,
    mnemonic: string | null,
    given: Readonly<RgbLibWebPublicKeys> | undefined,
    lease?: WalletLease
  ): Promise<WasmSession> {
    const profile = walletProfile(runtime, options, mnemonic, given);
    const { keys, wasmNetwork, witnessVersion, bridgeNetwork } = profile;
    // The same ID as the React Native engine for the same keys and network.
    const id = bytesToHex(
      sha256(
        utf8ToBytes(
          `${bridgeNetwork}:${options.witnessVersion}:${keys.accountXpubVanilla}:${keys.accountXpubColored}`
        )
      )
    );
    const release = lease ?? (await acquireWalletLock(profile.lockName));
    // A VSS restore cut short (tab closed) left the previous snapshot in its
    // stash: put it back before rgb-lib reads the key. A reopen inside that
    // restore (`lease` given) keeps the stash.
    if (!lease) {
      try {
        if (await recoverStash(profile.snapshotKey, 'init'))
          logger.warn(
            'RgbLibWeb: put back the wallet state an unfinished VSS restore had set aside'
          );
      } catch (error) {
        release();
        throw error;
      }
    }
    const reuse: AddressReuse = {
      reuseAddresses: options.reuseAddresses ?? false,
      reuseColoredAddresses: options.reuseColoredAddresses ?? false,
    };
    const create = () =>
      runtime.Wallet.create(
        {
          dataDir: options.dataDir,
          bitcoinNetwork: wasmNetwork,
          databaseType: 'Sqlite',
          maxAllocationsPerUtxo: options.maxAllocationsPerUtxo,
          supportedSchemas: [
            ...supportedSchemas(options.network, options.allowRecklessSchemas),
          ],
          allowRecklessSchemas: options.allowRecklessSchemas,
          addressReuseVanilla: reuse.reuseAddresses,
          addressReuseColoredAuto: reuse.reuseColoredAddresses,
        },
        {
          accountXpubVanilla: keys.accountXpubVanilla,
          accountXpubColored: keys.accountXpubColored,
          masterFingerprint: keys.masterFingerprint,
          vanillaKeychain: null,
          witnessVersion,
          mnemonic,
        }
      );
    let wallet: RgbLibWasmWallet;
    try {
      // One retry per setting at most: rgb-lib reports one at a time.
      for (let attempt = 0; ; attempt++) {
        try {
          wallet = await create();
          break;
        } catch (error) {
          const adopt =
            attempt < 2 ? adoptableSetting(error, options) : undefined;
          if (!adopt || reuse[adopt.option] === adopt.value) throw error;
          reuse[adopt.option] = adopt.value;
        }
      }
    } catch (error) {
      release();
      throw error;
    }
    return new WasmSession(
      runtime,
      wallet,
      wasmNetwork,
      { id, network: bridgeNetwork },
      keys.masterFingerprint,
      release,
      profile.stateKey,
      profile.snapshotKey,
      reuse
    );
  }

  /**
   * Writes pending state to IndexedDB and frees the WASM wallet, but keeps
   * its Web Lock: the returned lease, for the next `open()` of this wallet.
   */
  async detach(): Promise<WalletLease> {
    await this.wallet.flush();
    this.online = undefined;
    this.wallet.free();
    return this.release;
  }

  /**
   * Writes pending state to IndexedDB, then releases the WASM wallet and its
   * lock. A failed flush keeps both, so a retry can flush again.
   */
  async close(): Promise<void> {
    await this.wallet.flush();
    this.online = undefined;
    this.wallet.free();
    this.release();
  }

  /** The online handle; WALLET_OFFLINE before goOnline. */
  connected(): unknown {
    if (this.online === undefined)
      throw new RgbLibWebError(
        'WALLET_OFFLINE',
        'Call unlock() before this operation'
      );
    return this.online;
  }

  /**
   * The online handle for a read that syncs first unless `skipSync`; a read
   * that skips works offline (null).
   */
  readHandle(skipSync: boolean): unknown {
    return skipSync ? (this.online ?? null) : this.connected();
  }

  async goOnline(
    config: ResolvedRgbLibWebConfig,
    signal?: AbortSignal
  ): Promise<void> {
    const ids = Object.keys(config.evmRpcUrls);
    this.online = await this.wallet.goOnline(
      {
        indexerConfig: { Esplora: { url: config.indexer.url } },
        skipConsistencyCheck: false,
        failedWitnessReceiveGraceSecs: FAILED_WITNESS_RECEIVE_GRACE_SECS,
        vanillaSyncLookback: VANILLA_SYNC_LOOKBACK,
        proxyAuthKeys: { ...config.proxyAuthKeys },
        // A Map by chain ID; the config keys are decimal strings.
        evmChains: new Map(
          ids.map((id) => [
            BigInt(id),
            {
              rpcUrl: config.evmRpcUrls[id]!,
              minMintLockBlocks: BigInt(config.evmMintLockBlocks[id]!.min),
              maxMintLockBlocks: BigInt(config.evmMintLockBlocks[id]!.max),
            },
          ])
        ),
      },
      signal
    );
  }

  /**
   * Synchronous WASM mutations queue their IndexedDB save and return before
   * it commits; success is reported only once the state is stored.
   */
  async persisted<T>(value: T): Promise<T> {
    await this.wallet.flush();
    return value;
  }

  /**
   * Syncs both keychains with every revealed script, as `syncWallet()` does on
   * React Native: the colored one, then the vanilla one.
   */
  async sync(signal?: AbortSignal): Promise<void> {
    const online = this.connected();
    await this.wallet.sync(
      online,
      { keychain: 'Colored', strategy: 'FullSync' },
      signal
    );
    await this.wallet.sync(
      online,
      {
        keychain: { Vanilla: { lookback: VANILLA_SYNC_LOOKBACK } },
        strategy: 'FullSync',
      },
      signal
    );
  }

  /** Signs a PSBT with the wallet keys and the default options (synchronous). */
  sign(psbt: string): string {
    return this.wallet.signPsbt(psbt, null);
  }

  /** The raw `checkIndexerUrl()` result (`"Esplora"`) for this wallet's network. */
  checkIndexerUrl(url: string): Promise<unknown> {
    return this.runtime.checkIndexerUrl(url, this.wasmNetwork);
  }

  /** The raw `inspectConsignment()` of consignment bytes (no wallet needed). */
  inspectConsignment(consignment: Uint8Array, bundleFilter: unknown): unknown {
    return this.runtime.inspectConsignment(consignment, bundleFilter);
  }

  /** The raw `invoiceData()` of an invoice string; the handle is freed. */
  invoiceData(invoice: string): unknown {
    const parsed = new this.runtime.Invoice(invoice);
    try {
      return parsed.invoiceData();
    } finally {
      parsed.free();
    }
  }
}
