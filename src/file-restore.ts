/**
 * `RgbLibWeb.restoreBackup()`: restores an `exportBackup()` file into the
 * place `RgbLibWeb.create(config)` opens, before any wallet is open there.
 *
 * rgb-lib-wasm 1.0.0-beta.8 restores a file only with its free function
 * `restoreBackup(bytes, password, dataDir)`, which writes the wallet under
 * `<dataDir>/<the backup's fingerprint>` and checks nothing else. So, with
 * the wallet's Web Lock held (an open wallet is WALLET_STORAGE_IN_USE):
 *
 * 1. restore into a scratch data directory, which proves the password and
 *    the format;
 * 2. check the restored wallet belongs to the config: fingerprint, network,
 *    witness version and xpubs (a mismatch is INVALID_PARAMS), and address
 *    reuse when the config gives it (WALLET_SETTING_MISMATCH; left out, the
 *    backup's value is kept and `create()` opens with it);
 * 3. write it at the wallet's key: with rgb-lib-wasm's own restore when the
 *    key is free, or, with `overwrite`, by copying the scratch snapshot over
 *    the old one in one IndexedDB transaction (`snapshots.ts`); without
 *    `overwrite` a saved wallet there is WALLET_INVALID_STATE;
 * 4. reset the SDK's VSS state of the wallet (`vss-state.ts`): an upload is
 *    due, no server version is known. rgb-lib-wasm's restored wallet knows no
 *    server version either, so its uploads conflict with a server copy
 *    (`BackupStoreVersionConflict`) until `restoreFromVss()` takes the
 *    server state; with no server copy the first upload creates one;
 * 5. delete the scratch snapshot, always.
 *
 * Nothing is written at the wallet's key before step 3; when step 4 fails,
 * step 3 is undone.
 *
 * Called by: `backend.ts`. Depends on: `runtime/snapshots.ts`,
 * `runtime/session.ts` (types), `vss-state.ts`, `errors.ts`.
 */
import { bytesToHex } from '@noble/hashes/utils.js';
import { logger } from '@utexo/rgb-sdk-core';
import {
  RgbLibWebError,
  settingMismatchError,
  toBackendError,
  unsupported,
} from './errors.js';
import { record, str } from './runtime/codec.js';
import { acquireWalletLock } from './runtime/lock.js';
import type { WalletProfile } from './runtime/session.js';
import {
  assertSnapshotStore,
  copySnapshot,
  deleteSnapshots,
  localDataError,
  putBack,
  snapshotExists,
  snapshotKey,
  snapshotKeys,
} from './runtime/snapshots.js';
import type { Previous } from './runtime/snapshots.js';
import type { RgbLibWasmRuntime } from './runtime/types.js';
import { EMPTY_VSS_STATE, openVssStateStore } from './vss-state.js';
import type { VssState } from './vss-state.js';

const OPERATION = 'restoreBackup';

/** Arguments of `RgbLibWeb.restoreBackup()`. */
export interface RgbLibWebRestoreBackupParams {
  /** The bytes of `exportBackup()`. */
  bytes: Uint8Array;
  /** The password it was exported with. */
  password: string;
  /**
   * Replace a wallet already saved in this profile (same data directory,
   * fingerprint and network). Default false: such a wallet is refused with
   * WALLET_INVALID_STATE.
   */
  overwrite?: boolean;
}

export interface PreparedFileRestore {
  bytes: Uint8Array;
  password: string;
  overwrite: boolean;
}

/** The message of a file this rgb-lib-wasm cannot read. */
export const UNREADABLE_BACKUP =
  'The backup cannot be read: it is damaged, not an exportBackup() file, or made with @utexo/rgb-lib-wasm 1.0.0-beta.7 or older, which 1.0.0-beta.8 cannot read. Restore such a wallet from VSS or its mnemonic instead';

/** rgb-lib-wasm texts of a file restore, by what they mean here. */
const WRONG_PASSWORD = /^The provided password is incorrect$/;
const UNREADABLE = /^(Invalid backup data|Backup version not supported)/;

/** The scratch data directory: no app uses this name. */
function scratchDir(): string {
  const random = new Uint8Array(12);
  globalThis.crypto.getRandomValues(random);
  return `@utexo/rgb-sdk-web:restore:${bytesToHex(random)}`;
}

function invalid(message: string, cause?: unknown): RgbLibWebError {
  return new RgbLibWebError(
    'INVALID_PARAMS',
    message,
    OPERATION,
    cause instanceof Error ? cause : undefined
  );
}

/** A rejection of the runtime's restore, as a public error. */
function restoreError(error: unknown): RgbLibWebError | unknown {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  if (WRONG_PASSWORD.test(message))
    return invalid('Wrong backup password', error);
  if (UNREADABLE.test(message)) return invalid(UNREADABLE_BACKUP, error);
  return toBackendError(error, OPERATION);
}

/**
 * Checks the restored wallet at `dataDir` is the profile's wallet. Reads it
 * watch-only; nothing is saved.
 */
async function checkOwner(
  runtime: RgbLibWasmRuntime,
  dataDir: string,
  profile: WalletProfile
): Promise<string> {
  const prefix = snapshotKey(dataDir, '');
  const keys = await snapshotKeys(prefix, OPERATION);
  const fingerprint = profile.keys.masterFingerprint.toLowerCase();
  const found = keys.map((k) => k.slice(prefix.length));
  if (found.length !== 1)
    throw new RgbLibWebError(
      'INVALID_NATIVE_RESPONSE',
      `The restore saved ${found.length} wallets, expected one`,
      OPERATION
    );
  if (found[0]!.toLowerCase() !== fingerprint)
    throw invalid(
      `The backup belongs to another wallet: master fingerprint ${found[0]}, this config has ${fingerprint}`
    );
  await checkProfile(runtime, dataDir, found[0]!, profile, 'backup');
  return found[0]!;
}

// The snapshot key has neither network nor witness version. Even an explicit
// overwrite must not replace a different wallet sharing that key.
async function checkProfile(
  runtime: RgbLibWasmRuntime,
  dataDir: string,
  fingerprint: string,
  profile: WalletProfile,
  source: 'backup' | 'saved wallet'
): Promise<void> {
  const wallet = await runtime.Wallet.load!(dataDir, fingerprint, null);
  try {
    const data = record(wallet.getWalletData(), 'wallet data');
    const saved = record(wallet.getKeys(), 'keys');
    const network = str(data.bitcoinNetwork, 'network');
    if (network !== profile.wasmNetwork)
      throw invalid(
        `The ${source} is of a ${network} wallet, this config is ${profile.wasmNetwork}`
      );
    const witness = str(saved.witnessVersion, 'witness version');
    if (witness !== profile.witnessVersion)
      throw invalid(
        `The ${source} is of a ${witness} wallet, this config is ${profile.witnessVersion}`
      );
    if (
      str(saved.accountXpubVanilla, 'vanilla xpub') !==
        profile.keys.accountXpubVanilla ||
      str(saved.accountXpubColored, 'colored xpub') !==
        profile.keys.accountXpubColored
    )
      throw invalid(`The ${source} has other account keys than this config`);
    // rgb-lib refuses to open a snapshot with other values; say it here,
    // as rgb-lib does (WALLET_SETTING_MISMATCH). A value the config leaves
    // out is the stored one: create() then opens with it. Absent in the
    // snapshot is rgb-lib's serde default, false.
    for (const [field, option, given] of [
      ['addressReuseVanilla', 'reuseAddresses', profile.reuseAddresses],
      [
        'addressReuseColoredAuto',
        'reuseColoredAddresses',
        profile.reuseColoredAddresses,
      ],
    ] as const) {
      const reuse = data[field] ?? false;
      if (typeof reuse !== 'boolean')
        throw new RgbLibWebError(
          'INVALID_NATIVE_RESPONSE',
          `${field} is not a boolean`,
          OPERATION
        );
      if (given !== undefined && reuse !== given)
        throw settingMismatchError(
          { setting: option, expected: String(reuse), provided: String(given) },
          OPERATION
        );
    }
  } finally {
    wallet.free();
  }
}

/** The state after a file restore: due, no version known, a new revision. */
function restoredState(old: VssState): VssState {
  return {
    ...EMPTY_VSS_STATE,
    pending: true,
    revision: old.revision + 1,
  };
}

/** A scratch snapshot left behind costs space only: logged, not thrown. */
async function removeScratch(scratch: string): Promise<void> {
  try {
    const left = await snapshotKeys(snapshotKey(scratch, ''), OPERATION);
    if (left.length) await deleteSnapshots(left, OPERATION);
  } catch (error) {
    logger.warn('RgbLibWeb: could not delete the scratch restore', {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

/** See the module comment. Resolves once the wallet is saved. */
export async function restoreFromFile(
  runtime: RgbLibWasmRuntime,
  profile: WalletProfile,
  prepared: PreparedFileRestore
): Promise<void> {
  if (
    typeof runtime.restoreBackup !== 'function' ||
    typeof runtime.Wallet.load !== 'function'
  )
    throw unsupported(
      OPERATION,
      'this runtime has no restoreBackup() or Wallet.load()'
    );
  const { bytes, password, overwrite } = prepared;
  const target = snapshotKey(profile.dataDir, profile.keys.masterFingerprint);
  // Every step below needs it; fail before the lock and the restore.
  assertSnapshotStore(OPERATION);
  const release = await acquireWalletLock(profile.lockName);
  try {
    // Before the restore: a refusal costs no decryption.
    if (!overwrite && (await snapshotExists(target, OPERATION)))
      throw localDataError(OPERATION);
    const scratch = scratchDir();
    try {
      try {
        await runtime.restoreBackup(bytes, password, scratch);
      } catch (error) {
        throw restoreError(error);
      }
      const saved = await checkOwner(runtime, scratch, profile);
      const store = openVssStateStore(profile.stateKey);
      let old: VssState;
      try {
        old = await store.load();
      } catch {
        old = EMPTY_VSS_STATE;
      }
      // Write the wallet: its key held nothing a moment ago, or overwrite.
      const restored = snapshotKey(scratch, saved);
      let previous: Previous;
      if (overwrite) {
        const exists = await snapshotExists(target, OPERATION);
        if (exists)
          await checkProfile(
            runtime,
            profile.dataDir,
            profile.keys.masterFingerprint,
            profile,
            'saved wallet'
          );
        previous = await copySnapshot(restored, target, exists, OPERATION);
      } else {
        previous = undefined;
        try {
          await runtime.restoreBackup(bytes, password, profile.dataDir);
        } catch (error) {
          // Saved in between: the same refusal as above.
          if (await snapshotExists(target, OPERATION).catch(() => false))
            throw localDataError(OPERATION);
          throw restoreError(error);
        }
      }
      try {
        await store.save(restoredState(old));
      } catch (error) {
        await putBack(target, previous, OPERATION);
        throw toBackendError(error, OPERATION);
      }
    } finally {
      await removeScratch(scratch);
    }
  } finally {
    release();
  }
}
