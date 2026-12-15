// The SDK's own VSS state (src/vss-state.ts), as wdk-wallet-rgb keeps it:
// the signing key from the seed and the identity that used the phrase key,
// the "due" mark around file backups (revision), the server version this
// wallet knows per identity, `backupRequired`, and `lastBackupError` across
// reloads. rgb-lib-wasm is faked; IndexedDB is faked where a test needs the
// state to survive a reload.
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import {
  bip39,
  deriveVssSigningKeyFromMnemonic,
  getBackupStoreId,
  logger,
} from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { KEYS, createFakeRuntime, rgbLibError } from '../fake-rgb-lib-wasm.mjs';

const ONLINE = {
  indexerUrl: 'http://127.0.0.1:3002',
  proxyEndpoint: 'rpc://127.0.0.1:3000/json-rpc',
};
const LOCAL_VSS = 'http://127.0.0.1:8181/vss';
const NIA = { ticker: 'T', name: 'Token', amounts: [10], precision: 0 };
const EXPLICIT = {
  serverUrl: 'https://vss.example/vss',
  storeId: 'store-1',
  signingKey: 'ab'.repeat(32),
};

const SEED_KEY = bytesToHex(
  hmac(
    sha256,
    new TextEncoder().encode('utexo-vss-signing-key-v1'),
    bip39.mnemonicToSeedSync(KEYS.mnemonic)
  )
);
const PHRASE_KEY = deriveVssSigningKeyFromMnemonic(KEYS.mnemonic);
const STORE = `wallet_${KEYS.masterFingerprint}_regtest_taproot_web`;
const LEGACY_STORE = getBackupStoreId(KEYS.masterFingerprint);

const OWN = 'own';
const PHRASE = 'phrase';
const LEGACY = 'legacy';
function identity(storeId, key) {
  if (storeId === STORE && key === SEED_KEY) return OWN;
  if (storeId === STORE && key === PHRASE_KEY) return PHRASE;
  if (storeId === LEGACY_STORE && key === PHRASE_KEY) return LEGACY;
  return `other:${storeId}`;
}

/**
 * A VSS server with versions per identity (store and key), and one wallet's
 * rgb-lib-wasm VSS behaviour: the version it saw per identity, a write over
 * another one is a conflict, one "changed" flag that a mutation sets and any
 * backup (file or VSS) clears, `ensureInitialBackup` only when it is set.
 */
function walletAndServer({
  versions = {},
  seen = {},
  changed = true,
  empty = false,
} = {}) {
  const state = { versions, seen, changed, current: null, fail: null };
  const uploads = [];
  const restoredFrom = [];
  const write = () => {
    if (state.fail) throw new Error(state.fail);
    const id = state.current;
    const now = versions[id];
    if (now !== undefined && seen[id] !== now)
      throw rgbLibError(
        'BackupStoreVersionConflict',
        `Backup store version conflict: ${id}`,
        { details: id }
      );
    versions[id] = (now ?? 0) + 1;
    seen[id] = versions[id];
    state.changed = false;
    uploads.push(id);
    return versions[id];
  };
  // Nothing local that a restore would replace, else the fake's own data.
  const local = empty
    ? {
        listAssets: () => ({ nia: [], ifa: [], bfa: [] }),
        listTransfers: () => [],
        listUnspents: () => [],
        listTransactions: () => [],
      }
    : {};
  return {
    state,
    uploads,
    restoredFrom,
    overrides: {
      configureVssBackup: (_url, storeId, key) => {
        state.current = identity(storeId, key);
      },
      ...local,
      issueAssetNia: (ticker, name, precision, amounts) => {
        state.changed = true;
        return {
          assetId: 'rgb:fake-asset',
          ticker,
          name,
          details: null,
          precision,
          issuedSupply: amounts.reduce((a, b) => a + b, 0n),
          timestamp: 1n,
          addedAt: 1n,
          balance: { settled: 10n, future: 10n, spendable: 10n },
          media: null,
        };
      },
      backupInfo: () => state.changed,
      backup: (password) => {
        state.changed = false;
        return new TextEncoder().encode(`backup:${password}`);
      },
      backupStoreInfo: async () => ({
        backupExists: versions[state.current] !== undefined,
        serverVersion:
          versions[state.current] === undefined
            ? null
            : BigInt(versions[state.current]),
        backupRequired: state.changed,
        lastBackupError: null,
      }),
      backupToStore: async () => write(),
      ensureInitialBackup: async () => (state.changed ? write() : null),
      restoreFromStore: async () => {
        const id = state.current;
        if (versions[id] === undefined)
          throw rgbLibError(
            'BackupNotFound',
            'Backup not found in the backup store'
          );
        seen[id] = versions[id];
        state.changed = false;
        restoredFrom.push(id);
      },
    },
  };
}

async function ready({ overrides, params = {} } = {}) {
  const runtime = createFakeRuntime({ overrides });
  const engine = new RgbLibWeb({
    network: 'regtest',
    ...ONLINE,
    ...('vss' in params ? {} : { vssUrl: LOCAL_VSS }),
    ...params,
    keys: KEYS.mnemonic,
    runtime,
  });
  await engine.init();
  const args = (name) => runtime.calls.filter((c) => c.name === name);
  return { engine, args };
}

/** Waits until every queued task, uploads included, has run. */
const drained = (engine) => engine.getAddress();

/**
 * A minimal IndexedDB: one database, object stores of strings, callbacks on
 * later microtasks, as the browser runs them after the call returns.
 */
function fakeIndexedDb() {
  const data = new Map();
  let created = false;
  const later = (fn) => queueMicrotask(fn);
  const db = {
    createObjectStore() {
      created = true;
    },
    close() {},
    transaction() {
      const tx = {
        error: null,
        oncomplete: null,
        onerror: null,
        onabort: null,
        objectStore: () => ({
          get(key) {
            const request = { result: undefined };
            later(() => {
              request.result = data.get(key);
              later(() => tx.oncomplete?.());
            });
            return request;
          },
          put(value, key) {
            const request = { result: key };
            later(() => {
              data.set(key, value);
              later(() => tx.oncomplete?.());
            });
            return request;
          },
        }),
      };
      return tx;
    },
  };
  return {
    data,
    open() {
      const request = {
        result: undefined,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
      };
      later(() => {
        request.result = db;
        if (!created) request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
  };
}

/** Installs a fake IndexedDB for one test. */
function withIndexedDb() {
  const idb = fakeIndexedDb();
  globalThis.indexedDB = idb;
  return idb;
}

afterEach(() => {
  delete globalThis.indexedDB;
});

describe('VSS signing key from the seed', () => {
  it('is HMAC-SHA256("utexo-vss-signing-key-v1", seed), not the phrase key', async () => {
    const { args } = await ready();
    assert.deepEqual(args('configureVssBackup')[0].args, [
      LOCAL_VSS,
      STORE,
      SEED_KEY,
    ]);
    assert.notEqual(SEED_KEY, PHRASE_KEY);
  });

  it('extra spaces in the phrase give the same key, as rgb-lib reads it', async () => {
    const runtime = createFakeRuntime();
    const engine = new RgbLibWeb({
      network: 'regtest',
      ...ONLINE,
      vssUrl: LOCAL_VSS,
      keys: `  ${KEYS.mnemonic.split(' ').join('  ')} `,
      runtime,
    });
    await engine.init();
    const configure = runtime.calls.find(
      (c) => c.name === 'configureVssBackup'
    );
    assert.equal(configure.args[2], SEED_KEY);
  });
});

describe('the identity with the phrase key', () => {
  it('restores from it when the seed identity has no backup, before the pre-beta.18 store', async () => {
    const vss = walletAndServer({
      versions: { [PHRASE]: 4, [LEGACY]: 2 },
      empty: true,
    });
    const { engine, args } = await ready({ overrides: vss.overrides });
    await engine.restoreFromVss();
    assert.deepEqual(vss.restoredFrom, [PHRASE]);
    const last = args('configureVssBackup').at(-1).args;
    assert.equal(identity(last[1], last[2]), OWN, 'VSS points back');
    // The seed identity has no copy yet: an upload is due.
    const info = await engine.getVssBackupInfo();
    assert.equal(info.backupExists, false);
    assert.equal(info.knownVersion, null);
    assert.equal(info.backupRequired, true);
    // The first mutation uploads with the seed key; the old copies stay.
    await engine.unlock();
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.deepEqual(vss.uploads, [OWN]);
    assert.equal(vss.state.versions[PHRASE], 4);
    assert.equal(vss.state.versions[LEGACY], 2);
  });

  it('first unlock after the upgrade: its own backup there moves to the seed identity', async () => {
    // The wallet uploaded version 4 with the phrase key; the pre-beta.18
    // store has an older copy, which is not touched.
    const vss = walletAndServer({
      versions: { [PHRASE]: 4, [LEGACY]: 2 },
      seen: { [PHRASE]: 4, [LEGACY]: 2 },
      changed: false,
    });
    const { engine } = await ready({ overrides: vss.overrides });
    await engine.unlock();
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.deepEqual(vss.uploads, [PHRASE, OWN]);
    assert.equal(vss.state.versions[LEGACY], 2);
    const info = await engine.getVssBackupInfo();
    assert.deepEqual(info, {
      backupExists: true,
      serverVersion: 1,
      knownVersion: 1,
      backupRequired: false,
      lastBackupError: null,
    });
  });

  it('a newer backup there from another device: uploads held', async (t) => {
    const warn = t.mock.method(logger, 'warn', () => undefined);
    const vss = walletAndServer({
      versions: { [PHRASE]: 7 },
      seen: { [PHRASE]: 5 },
    });
    const { engine, args } = await ready({ overrides: vss.overrides });
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.deepEqual(vss.uploads, []);
    assert.equal(args('ensureInitialBackup').length, 0);
    assert.match(warn.mock.calls[0].arguments[0], /newer backup/);
    // An explicit upload is the user's choice: it goes to the seed identity.
    assert.equal(await engine.backupToVss(), 1);
    assert.deepEqual(vss.uploads, [OWN]);
  });

  it('an empty wallet that skipped the restore: a backup there holds uploads', async (t) => {
    const warn = t.mock.method(logger, 'warn', () => undefined);
    const vss = walletAndServer({ versions: { [PHRASE]: 3 }, empty: true });
    const { engine, args } = await ready({ overrides: vss.overrides });
    await engine.unlock();
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.equal(args('ensureInitialBackup').length, 0);
    assert.match(warn.mock.calls[0].arguments[0], /was not restored/);
  });

  it('an explicit vss identity has no legacy identities', async () => {
    const vss = walletAndServer({ versions: { [PHRASE]: 3 }, empty: true });
    const { engine, args } = await ready({
      params: { vss: EXPLICIT },
      overrides: vss.overrides,
    });
    await assert.rejects(engine.restoreFromVss(), /backup not found/i);
    assert.equal(args('configureVssBackup').length, 1);
  });
});

describe('the "due" mark around file backups', () => {
  it('exportBackup() of a changed wallet marks an upload due', async () => {
    const vss = walletAndServer();
    const { engine, args } = await ready({ overrides: vss.overrides });
    await engine.backupToVss();
    // A change rgb-lib noticed (getAddress() is one) and no upload since.
    vss.state.changed = true;
    await engine.exportBackup({ password: 'pw' });
    assert.equal(vss.state.changed, false, "rgb-lib's flag is cleared");
    const info = await engine.getVssBackupInfo();
    assert.equal(info.serverVersion, info.knownVersion);
    assert.equal(info.backupRequired, true);
    // The next automatic upload is a full one, then the mark is cleared.
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.equal(args('backupToStore').length, 2);
    assert.equal(args('ensureInitialBackup').length, 0);
    assert.equal((await engine.getVssBackupInfo()).backupRequired, false);
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.equal(args('ensureInitialBackup').length, 1);
  });

  it('an export of an unchanged wallet marks nothing', async () => {
    const vss = walletAndServer();
    const { engine } = await ready({ overrides: vss.overrides });
    await engine.backupToVss();
    await engine.exportBackup({ password: 'pw' });
    assert.equal((await engine.getVssBackupInfo()).backupRequired, false);
  });

  it('a failed upload keeps the mark', async (t) => {
    t.mock.method(logger, 'warn', () => undefined);
    const vss = walletAndServer();
    const { engine } = await ready({ overrides: vss.overrides });
    await engine.backupToVss();
    vss.state.changed = true;
    await engine.exportBackup({ password: 'pw' });
    vss.state.fail = 'Network error: VSS server unreachable';
    await assert.rejects(engine.backupToVss(), /unreachable/);
    vss.state.fail = null;
    assert.equal((await engine.getVssBackupInfo()).backupRequired, true);
    await engine.issueAssetNia(NIA);
    await drained(engine);
    assert.equal((await engine.getVssBackupInfo()).backupRequired, false);
  });

  it('with VSS off, exportBackup() reads no flag', async () => {
    const vss = walletAndServer();
    const { engine, args } = await ready({
      params: { vssUrl: null },
      overrides: vss.overrides,
    });
    await engine.exportBackup({ password: 'pw' });
    assert.equal(args('backupInfo').length, 0);
  });
});

describe('known version and backupRequired', () => {
  it('backupToVss() and the automatic upload record the version', async () => {
    const vss = walletAndServer();
    const { engine } = await ready({ overrides: vss.overrides });
    assert.equal((await engine.getVssBackupInfo()).knownVersion, null);
    assert.equal(await engine.backupToVss(), 1);
    assert.equal((await engine.getVssBackupInfo()).knownVersion, 1);
    await engine.issueAssetNia(NIA);
    await drained(engine);
    const info = await engine.getVssBackupInfo();
    assert.equal(info.knownVersion, 2);
    assert.equal(info.serverVersion, 2);
    assert.equal(info.backupRequired, false);
  });

  it('a restore records the server version', async () => {
    const vss = walletAndServer({ versions: { [OWN]: 9 } });
    const { engine } = await ready({ overrides: vss.overrides });
    await engine.restoreFromVss({ overwrite: true });
    assert.deepEqual(await engine.getVssBackupInfo(), {
      backupExists: true,
      serverVersion: 9,
      knownVersion: 9,
      backupRequired: false,
      lastBackupError: null,
    });
  });

  it('another device uploaded since: required, though nothing changed here', async () => {
    const vss = walletAndServer();
    const { engine } = await ready({ overrides: vss.overrides });
    await engine.backupToVss();
    vss.state.versions[OWN] = 5;
    const info = await engine.getVssBackupInfo();
    assert.equal(info.serverVersion, 5);
    assert.equal(info.knownVersion, 1);
    assert.equal(info.backupRequired, true);
  });

  it('no server copy: required, though nothing changed here', async () => {
    const vss = walletAndServer({ changed: false });
    const { engine } = await ready({ overrides: vss.overrides });
    const info = await engine.getVssBackupInfo();
    assert.equal(info.backupExists, false);
    assert.equal(info.backupRequired, true);
  });

  it('a failed upload sets lastBackupError; a success clears it', async () => {
    const vss = walletAndServer();
    const { engine } = await ready({ overrides: vss.overrides });
    vss.state.fail = 'Network error: VSS server unreachable';
    await assert.rejects(engine.backupToVss());
    assert.match(
      (await engine.getVssBackupInfo()).lastBackupError,
      /unreachable/
    );
    vss.state.fail = null;
    await engine.backupToVss();
    assert.equal((await engine.getVssBackupInfo()).lastBackupError, null);
  });
});

describe('VSS state across reloads (IndexedDB)', () => {
  it('known version, mark and last error survive a reload', async (t) => {
    t.mock.method(logger, 'warn', () => undefined);
    const idb = withIndexedDb();
    const vss = walletAndServer();
    const first = await ready({ overrides: vss.overrides });
    await first.engine.backupToVss();
    vss.state.changed = true;
    await first.engine.exportBackup({ password: 'pw' });
    vss.state.fail = 'Network error: VSS server unreachable';
    await first.engine.issueAssetNia(NIA);
    await drained(first.engine);
    await first.engine.destroy();
    vss.state.fail = null;
    assert.equal(idb.data.size, 1);
    const stored = [...idb.data.values()][0];
    assert.ok(!stored.includes(SEED_KEY), 'no key in the state');

    const next = await ready({ overrides: vss.overrides });
    const info = await next.engine.getVssBackupInfo();
    assert.equal(info.knownVersion, 1);
    assert.match(info.lastBackupError, /unreachable/);
    assert.equal(info.backupRequired, true, 'the mark is kept');
    // The marked upload is a full one.
    await next.engine.issueAssetNia(NIA);
    await drained(next.engine);
    assert.equal(next.args('backupToStore').length, 1);
    assert.equal(next.args('ensureInitialBackup').length, 0);
    assert.deepEqual(vss.uploads, [OWN, OWN]);
    const after = await next.engine.getVssBackupInfo();
    assert.equal(after.lastBackupError, null);
    assert.equal(after.knownVersion, 2);
    assert.equal(after.backupRequired, false);
  });

  it('a state that cannot be read counts as due', async () => {
    const idb = withIndexedDb();
    const vss = walletAndServer();
    const first = await ready({ overrides: vss.overrides });
    await first.engine.backupToVss();
    await first.engine.destroy();
    for (const key of idb.data.keys()) idb.data.set(key, '{not json');
    const next = await ready({ overrides: vss.overrides });
    const info = await next.engine.getVssBackupInfo();
    assert.equal(info.knownVersion, null);
    assert.equal(info.backupRequired, true);
  });

  it('the known version belongs to one identity', async () => {
    withIndexedDb();
    const vss = walletAndServer();
    const first = await ready({ overrides: vss.overrides });
    await first.engine.backupToVss();
    await first.engine.destroy();
    const other = await ready({
      params: { vss: EXPLICIT },
      overrides: vss.overrides,
    });
    assert.equal((await other.engine.getVssBackupInfo()).knownVersion, null);
  });
});
