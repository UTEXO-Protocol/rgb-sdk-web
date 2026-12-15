/**
 * The SDK's own VSS state of one wallet, kept next to its IndexedDB snapshot
 * (as wdk-wallet-rgb keeps `wdk-vss-state.json` in the wallet directory):
 *
 * - `pending`, `revision`: an upload is due that rgb-lib-wasm's own "changed
 *   since the last backup" flag may no longer show. `exportBackup()` clears
 *   that flag (wasm `backup()` records the backup time), so the SDK marks the
 *   upload due first, as a new revision. An upload clears the mark only if no
 *   newer revision came while it ran.
 * - `versions`: the server version this wallet last uploaded or restored, per
 *   VSS identity (server, store and signing key). The identity is named by a
 *   hash, never by the key.
 * - `lastError`: the error of the last failed upload, null after a success.
 *   rgb-lib-wasm keeps its own only in memory.
 *
 * Stored in IndexedDB (database `@utexo/rgb-sdk-web`, not rgb-lib-wasm's),
 * keyed like the wallet snapshot. Where IndexedDB is missing (Node, tests) the
 * state lives in memory for the session. A state that cannot be read counts
 * as an upload due.
 *
 * Called by: `backend.ts`. Depends on: nothing of the runtime.
 */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { VssBackupInfo } from '@utexo/rgb-sdk-core';

/**
 * `getVssBackupInfo()` of this SDK: core's `VssBackupInfo` and the server
 * version this wallet last uploaded or restored (`knownVersion`, null when
 * none is known). An upload conflicts unless the server holds that version.
 * `backupRequired` is true when the wallet changed since its last upload
 * (also when a file backup took the change over), when the server has no
 * copy, or when it holds another version than `knownVersion`.
 * `lastBackupError` survives a reload.
 */
export interface RgbLibWebVssBackupInfo extends VssBackupInfo {
  serverVersion: number | null;
  knownVersion: number | null;
  lastBackupError: string | null;
}

export interface VssState {
  readonly pending: boolean;
  readonly revision: number;
  readonly lastError: string | null;
  /** Server version by identity (`vssTargetId`). */
  readonly versions: Readonly<Record<string, number>>;
}

export const EMPTY_VSS_STATE: VssState = Object.freeze({
  pending: false,
  revision: 0,
  lastError: null,
  versions: Object.freeze({}),
});

/** A state that cannot be read: an upload is due, no version is known. */
const DAMAGED: VssState = Object.freeze({ ...EMPTY_VSS_STATE, pending: true });

/** Names a VSS identity without its key: a domain-separated hash. */
export function vssTargetId(
  serverUrl: string,
  storeId: string,
  signingKeyHex: string
): string {
  return bytesToHex(
    sha256(
      utf8ToBytes(
        `utexo-vss-target-v1\n${serverUrl}\n${storeId}\n${signingKeyHex.toLowerCase()}`
      )
    )
  );
}

const HEX_32 = /^[0-9a-f]{64}$/;

/** The stored JSON, checked; `DAMAGED` when it is not a state. */
export function parseVssState(text: unknown): VssState {
  if (text === undefined || text === null) return EMPTY_VSS_STATE;
  try {
    const v = JSON.parse(String(text)) as Record<string, unknown>;
    if (
      typeof v !== 'object' ||
      v === null ||
      typeof v.pending !== 'boolean' ||
      !Number.isSafeInteger(v.revision) ||
      (v.revision as number) < 0 ||
      (v.lastError !== null && typeof v.lastError !== 'string') ||
      typeof v.versions !== 'object' ||
      v.versions === null
    )
      return DAMAGED;
    const versions: Record<string, number> = {};
    for (const [id, version] of Object.entries(v.versions)) {
      if (
        !HEX_32.test(id) ||
        !Number.isSafeInteger(version) ||
        (version as number) < 0
      )
        return DAMAGED;
      versions[id] = version as number;
    }
    return {
      pending: v.pending,
      revision: v.revision as number,
      lastError: v.lastError as string | null,
      versions,
    };
  } catch {
    return DAMAGED;
  }
}

export interface VssStateStore {
  load(): Promise<VssState>;
  save(state: VssState): Promise<void>;
}

// ── IndexedDB, described by shape (the build has no DOM types) ──────────────

interface IdbRequest<T> {
  result: T;
  error: unknown;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}
interface IdbOpenRequest extends IdbRequest<IdbDatabase> {
  onupgradeneeded: (() => void) | null;
  onblocked: (() => void) | null;
}
interface IdbTransaction {
  objectStore(name: string): {
    get(key: string): IdbRequest<unknown>;
    put(value: string, key: string): IdbRequest<unknown>;
  };
  error: unknown;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
}
interface IdbDatabase {
  createObjectStore(name: string): unknown;
  transaction(store: string, mode: 'readonly' | 'readwrite'): IdbTransaction;
  close(): void;
}
interface IdbFactory {
  open(name: string, version: number): IdbOpenRequest;
}

const DB_NAME = '@utexo/rgb-sdk-web';
const STORE_NAME = 'vss-state';

function indexedDb(): IdbFactory | undefined {
  const idb = (globalThis as { indexedDB?: IdbFactory }).indexedDB;
  return typeof idb?.open === 'function' ? idb : undefined;
}

function openDb(idb: IdbFactory): Promise<IdbDatabase> {
  return new Promise((resolve, reject) => {
    const request = idb.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error('IndexedDB open blocked by another connection'));
  });
}

async function withStore<T>(
  idb: IdbFactory,
  mode: 'readonly' | 'readwrite',
  use: (store: ReturnType<IdbTransaction['objectStore']>) => IdbRequest<T>
): Promise<T> {
  const db = await openDb(idb);
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = use(tx.objectStore(STORE_NAME));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? request.error);
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB abort'));
    });
  } finally {
    db.close();
  }
}

/**
 * The store of one wallet: `key` is the wallet snapshot's (data directory,
 * master fingerprint, network). In memory where IndexedDB is missing.
 */
export function openVssStateStore(key: string): VssStateStore {
  const idb = indexedDb();
  if (!idb) {
    let kept: string | undefined;
    return {
      load: async () => parseVssState(kept),
      save: async (state) => {
        kept = JSON.stringify(state);
      },
    };
  }
  return {
    load: async () =>
      parseVssState(await withStore(idb, 'readonly', (s) => s.get(key))),
    save: async (state) => {
      await withStore(idb, 'readwrite', (s) =>
        s.put(JSON.stringify(state), key)
      );
    },
  };
}
