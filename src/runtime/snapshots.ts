/**
 * rgb-lib-wasm's own wallet snapshots in IndexedDB, for the file restore
 * (`RgbLibWeb.restoreBackup()`) and the VSS restore's reopen. rgb-lib-wasm
 * 1.0.0-beta.9 (as beta.8) keeps each
 * wallet as one string value in the database `rgb_lib_wallet`, object store
 * `snapshots`, under the key `<dataDir>/<masterFingerprint>` (Rust's
 * `PathBuf::join`). The value holds no key or path, so a snapshot restored
 * under one data directory is the same snapshot under another.
 *
 * The SDK never reads or changes a value: it lists the keys of a scratch
 * restore, copies a value to the wallet's key (one transaction that also
 * checks what is there), puts the previous value back, and deletes scratch
 * keys. The layout is pinned by `tests/unit/file-restore.test.mjs` and the
 * e2e restore against the real runtime.
 *
 * Called by: `backend.ts` (file restore; the VSS restore that adopts the
 * backup's address reuse). Depends on: `errors.ts`.
 */
import { RgbLibWebError, unsupported } from '../errors.js';

const DB_NAME = 'rgb_lib_wallet';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';

/** The snapshot key of rgb-lib-wasm: `PathBuf::from(dataDir).join(fp)`. */
export function snapshotKey(dataDir: string, masterFingerprint: string) {
  return dataDir.endsWith('/')
    ? `${dataDir}${masterFingerprint}`
    : `${dataDir}/${masterFingerprint}`;
}

// ── IndexedDB, described by shape (the build has no DOM types) ──────────────

interface Request<T> {
  result: T;
  error: unknown;
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
}
interface Store {
  get(key: string): Request<unknown>;
  put(value: unknown, key: string): Request<unknown>;
  delete(key: string): Request<unknown>;
  getAllKeys(): Request<unknown[]>;
}
interface Transaction {
  objectStore(name: string): Store;
  abort(): void;
  error: unknown;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
  onabort: (() => void) | null;
}
interface Database {
  readonly objectStoreNames: { contains(name: string): boolean };
  createObjectStore(name: string): unknown;
  transaction(store: string, mode: 'readonly' | 'readwrite'): Transaction;
  close(): void;
}
interface OpenRequest extends Request<Database> {
  onupgradeneeded: (() => void) | null;
  onblocked: (() => void) | null;
}
interface Factory {
  open(name: string, version: number): OpenRequest;
}

function factory(operation: string): Factory {
  const idb = (globalThis as { indexedDB?: Factory }).indexedDB;
  if (typeof idb?.open !== 'function')
    throw unsupported(operation, 'IndexedDB is not available here');
  return idb;
}

/** Rejects with UNSUPPORTED_CAPABILITY where there is no IndexedDB. */
export function assertSnapshotStore(operation: string): void {
  factory(operation);
}

function openDb(operation: string): Promise<Database> {
  const idb = factory(operation);
  return new Promise((resolve, reject) => {
    const request = idb.open(DB_NAME, DB_VERSION);
    // As rgb-lib-wasm opens it: version 1, one object store.
    request.onupgradeneeded = () => {
      // A throw here would leave the promise pending: reject instead.
      try {
        if (!request.result.objectStoreNames.contains(STORE_NAME))
          request.result.createObjectStore(STORE_NAME);
      } catch (error) {
        reject(error);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error('IndexedDB open blocked by another connection'));
  });
}

/**
 * Runs `use` in one transaction; resolves with its value when the
 * transaction commits. `use` may abort with `tx.abort()` and a reason.
 */
async function transact<T>(
  mode: 'readonly' | 'readwrite',
  operation: string,
  use: (store: Store, tx: Transaction, done: (value: T) => void) => void
): Promise<T> {
  const db = await openDb(operation);
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      let value: T;
      let failure: unknown;
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(failure ?? tx.error);
      tx.onabort = () =>
        reject(failure ?? tx.error ?? new Error('IndexedDB abort'));
      try {
        use(tx.objectStore(STORE_NAME), tx, (v) => {
          value = v;
        });
      } catch (error) {
        failure = error;
        tx.abort();
      }
    });
  } finally {
    db.close();
  }
}

/** Every snapshot key that starts with `prefix`. */
export function snapshotKeys(
  prefix: string,
  operation: string
): Promise<string[]> {
  return transact('readonly', operation, (store, _tx, done) => {
    const request = store.getAllKeys();
    request.onsuccess = () =>
      done(
        request.result.filter(
          (k): k is string => typeof k === 'string' && k.startsWith(prefix)
        )
      );
  });
}

/** Whether `key` holds a snapshot. */
export function snapshotExists(
  key: string,
  operation: string
): Promise<boolean> {
  return transact('readonly', operation, (store, _tx, done) => {
    const request = store.get(key);
    request.onsuccess = () => done(request.result !== undefined);
  });
}

/** What `copySnapshot` replaced: the previous value, or none. */
export type Previous = { value: unknown } | undefined;

/**
 * Copies the snapshot at `from` to `to` in one transaction. When `to` holds
 * one already and `overwrite` is false, nothing changes and it rejects with
 * WALLET_INVALID_STATE. Resolves with the value it replaced.
 */
export function copySnapshot(
  from: string,
  to: string,
  overwrite: boolean,
  operation: string
): Promise<Previous> {
  let refused: RgbLibWebError | undefined;
  return transact<Previous>('readwrite', operation, (store, tx, done) => {
    const source = store.get(from);
    source.onsuccess = () => {
      if (source.result === undefined) {
        refused = new RgbLibWebError(
          'INVALID_NATIVE_RESPONSE',
          'The restored snapshot is missing',
          operation
        );
        tx.abort();
        return;
      }
      const target = store.get(to);
      target.onsuccess = () => {
        if (target.result !== undefined && !overwrite) {
          refused = localDataError(operation);
          tx.abort();
          return;
        }
        done(
          target.result === undefined ? undefined : { value: target.result }
        );
        store.put(source.result, to);
      };
    };
  }).catch((error: unknown) => {
    throw refused ?? error;
  });
}

/** Puts back what `copySnapshot` replaced at `key` (deletes a new one). */
export function putBack(
  key: string,
  previous: Previous,
  operation: string
): Promise<void> {
  return transact('readwrite', operation, (store, _tx, done) => {
    if (previous) store.put(previous.value, key);
    else store.delete(key);
    done(undefined);
  });
}

/**
 * Removes the snapshot at `key` in one transaction and resolves with it, for
 * `putBack`. The VSS restore uses it to reopen a wallet with the backup's
 * address reuse settings (`backend.ts`).
 */
export function takeSnapshot(
  key: string,
  operation: string
): Promise<Previous> {
  return transact<Previous>('readwrite', operation, (store, _tx, done) => {
    const request = store.get(key);
    request.onsuccess = () => {
      if (request.result === undefined) {
        done(undefined);
        return;
      }
      done({ value: request.result });
      store.delete(key);
    };
  });
}

/**
 * Where the VSS restore keeps a wallet's previous snapshot while it reopens the
 * wallet with the backup's address reuse (`backend.ts` `restoreVss`). It is in
 * IndexedDB, not in memory, so a tab closed mid-restore loses nothing: the
 * next open puts it back (`recoverStash`). The leading NUL keeps it out of
 * any `<dataDir>/` prefix that `snapshotKeys` lists.
 */
export function stashKey(key: string): string {
  return `\u0000rgb-sdk-web/vss-restore/${key}`;
}

/**
 * Moves the snapshot at `key` to `stashKey(key)` in one transaction (`null`
 * there when `key` holds none). A stash already there is the older original
 * and is kept.
 */
export function stashSnapshot(key: string, operation: string): Promise<void> {
  const stash = stashKey(key);
  return transact('readwrite', operation, (store, _tx, done) => {
    const kept = store.get(stash);
    kept.onsuccess = () => {
      if (kept.result !== undefined) {
        store.delete(key);
        done(undefined);
        return;
      }
      const current = store.get(key);
      current.onsuccess = () => {
        store.put(current.result === undefined ? null : current.result, stash);
        store.delete(key);
        done(undefined);
      };
    };
  });
}

/**
 * Puts the stash of `key` back at `key` and removes it, in one transaction:
 * a `null` stash deletes `key`. Resolves `false`, changing nothing, when
 * there is no stash.
 */
export function unstashSnapshot(
  key: string,
  operation: string
): Promise<boolean> {
  const stash = stashKey(key);
  return transact<boolean>('readwrite', operation, (store, _tx, done) => {
    const kept = store.get(stash);
    kept.onsuccess = () => {
      if (kept.result === undefined) {
        done(false);
        return;
      }
      if (kept.result === null) store.delete(key);
      else store.put(kept.result, key);
      store.delete(stash);
      done(true);
    };
  });
}

/** Removes the stash of `key`: the restore that made it succeeded. */
export function dropStash(key: string, operation: string): Promise<void> {
  return deleteSnapshots([stashKey(key)], operation);
}

/**
 * Before a wallet opens: a stash left by a VSS restore that never finished
 * (the tab closed) is the wallet's last state the user kept, so it goes back
 * to `key`. Nothing to do without IndexedDB (no stash can exist there).
 */
export async function recoverStash(
  key: string,
  operation: string
): Promise<boolean> {
  if (typeof (globalThis as { indexedDB?: unknown }).indexedDB === 'undefined')
    return false;
  return unstashSnapshot(key, operation);
}

/** Deletes `keys`. */
export function deleteSnapshots(
  keys: readonly string[],
  operation: string
): Promise<void> {
  return transact('readwrite', operation, (store, _tx, done) => {
    for (const key of keys) store.delete(key);
    done(undefined);
  });
}

export function localDataError(operation: string): RgbLibWebError {
  return new RgbLibWebError(
    'WALLET_INVALID_STATE',
    'This wallet already has local data; pass { overwrite: true } to replace it with the backup',
    operation
  );
}
