// RgbLibWeb.restoreBackup(params, config): the file restore before create()
// (src/file-restore.ts, src/runtime/snapshots.ts). A fake IndexedDB holds
// rgb-lib-wasm's snapshots (`rgb_lib_wallet`/`snapshots`, keyed
// `<dataDir>/<fingerprint>`) and the SDK's VSS state; the fake runtime's
// restoreBackup() and Wallet.load() work on it as rgb-lib-wasm 1.0.0-beta.8
// does (src/wallet/backup.rs restore_backup, offline.rs Wallet::load).
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findWalletSettingMismatch, isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { KEYS, createFakeRuntime, rgbLibError } from '../fake-rgb-lib-wasm.mjs';
import { REAL_LOCKS } from '../support/no-web-locks.mjs';

const ONLINE = {
  indexerUrl: 'http://127.0.0.1:3002',
  proxyEndpoint: 'rpc://127.0.0.1:3000/json-rpc',
};
const LOCAL_VSS = 'http://127.0.0.1:8282/vss';
const PASSWORD = 'secret-pw';
const SNAPSHOTS = ['rgb_lib_wallet', 'snapshots'];
const VSS_STATE = ['@utexo/rgb-sdk-web', 'vss-state'];

// ── a fake IndexedDB: several databases, aborts roll back ───────────────────

function fakeIndexedDb() {
  /** name → Map(store → Map(key → value)) */
  const dbs = new Map();
  const later = (fn) => queueMicrotask(fn);
  function database(name) {
    const stores = dbs.get(name);
    return {
      objectStoreNames: { contains: (s) => stores.has(s) },
      createObjectStore(s) {
        stores.set(s, new Map());
      },
      close() {},
      transaction(storeName) {
        const data = stores.get(storeName);
        if (!data) throw new Error(`NotFoundError: ${storeName}`);
        const before = new Map(data);
        let pending = 0;
        let finished = false;
        const tx = {
          error: null,
          oncomplete: null,
          onerror: null,
          onabort: null,
          abort() {
            if (finished) return;
            finished = true;
            data.clear();
            for (const [k, v] of before) data.set(k, v);
            later(() => tx.onabort?.());
          },
          objectStore: () => store,
        };
        const settle = () =>
          later(() => {
            if (!finished && pending === 0) {
              finished = true;
              tx.oncomplete?.();
            }
          });
        const request = (op) => {
          const r = { result: undefined, error: null, onsuccess: null };
          pending++;
          later(() => {
            if (finished) return;
            r.result = op();
            pending--;
            r.onsuccess?.();
            settle();
          });
          return r;
        };
        const store = {
          get: (k) => request(() => data.get(k)),
          put: (v, k) => request(() => (data.set(k, v), k)),
          delete: (k) => request(() => void data.delete(k)),
          getAllKeys: () => request(() => [...data.keys()]),
        };
        return tx;
      },
    };
  }
  return {
    open(name) {
      const request = {
        result: undefined,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
      };
      later(() => {
        const fresh = !dbs.has(name);
        if (fresh) dbs.set(name, new Map());
        request.result = database(name);
        if (fresh) request.onupgradeneeded?.();
        request.onsuccess?.();
      });
      return request;
    },
    /** The Map of one object store (created when missing). */
    store([db, store]) {
      if (!dbs.has(db)) dbs.set(db, new Map());
      const stores = dbs.get(db);
      if (!stores.has(store)) stores.set(store, new Map());
      return stores.get(store);
    },
  };
}

let idb;
afterEach(() => {
  delete globalThis.indexedDB;
  idb = undefined;
});
function withIndexedDb() {
  idb = fakeIndexedDb();
  globalThis.indexedDB = idb;
  return idb;
}

// ── a fake backup file and the runtime calls that read it ──────────────────

const MANIFEST = {
  masterFingerprint: KEYS.masterFingerprint,
  bitcoinNetwork: 'Regtest',
  witnessVersion: 'Taproot',
  accountXpubVanilla: KEYS.accountXpubVanilla,
  accountXpubColored: KEYS.accountXpubColored,
  addressReuseVanilla: false,
};

function backupFile(manifest = {}, password = PASSWORD, assets = ['rgb:a']) {
  return new TextEncoder().encode(
    JSON.stringify({
      format: 'fake-backup',
      password,
      manifest: { ...MANIFEST, ...manifest },
      assets,
    })
  );
}

/** `PathBuf::from(dataDir).join(fp)`. */
const keyOf = (dataDir, fp) =>
  dataDir.endsWith('/') ? `${dataDir}${fp}` : `${dataDir}/${fp}`;

function withFileRestore(runtime) {
  const snapshots = () => idb.store(SNAPSHOTS);
  runtime.restoreBackup = async (bytes, password, dataDir) => {
    runtime.calls.push({ name: 'restoreBackup', args: [dataDir] });
    let file;
    try {
      file = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw rgbLibError('InvalidBackup', 'Invalid backup data');
    }
    if (file.format !== 'fake-backup')
      throw rgbLibError('InvalidBackup', 'Invalid backup data');
    if (file.password !== password)
      throw rgbLibError('WrongPassword', 'The provided password is incorrect');
    const key = keyOf(dataDir, file.manifest.masterFingerprint);
    if (snapshots().has(key))
      throw rgbLibError(
        'WalletDirAlreadyExists',
        `The specified wallet directory already exists: ${key}`,
        { path: key }
      );
    snapshots().set(
      key,
      JSON.stringify({ manifest: file.manifest, assets: file.assets })
    );
  };
  runtime.Wallet.load = async (dataDir, fp, mnemonic) => {
    runtime.calls.push({ name: 'load', args: [dataDir, fp, mnemonic] });
    const key = keyOf(dataDir, fp);
    const value = snapshots().get(key);
    if (value === undefined)
      throw rgbLibError(
        'InexistentWalletManifest',
        `Inexistent wallet manifest: ${key}`,
        { path: key }
      );
    const { manifest } = JSON.parse(value);
    return {
      getWalletData: () => ({
        bitcoinNetwork: manifest.bitcoinNetwork,
        addressReuseVanilla: manifest.addressReuseVanilla,
        addressReuseColoredAuto: manifest.addressReuseColoredAuto,
      }),
      getKeys: () => ({
        accountXpubVanilla: manifest.accountXpubVanilla,
        accountXpubColored: manifest.accountXpubColored,
        masterFingerprint: manifest.masterFingerprint,
        vanillaKeychain: null,
        mnemonic: null,
        witnessVersion: manifest.witnessVersion,
      }),
      free: () => runtime.calls.push({ name: 'loadFree', args: [] }),
    };
  };
  return runtime;
}

function setup({ overrides } = {}) {
  withIndexedDb();
  const runtime = withFileRestore(createFakeRuntime({ overrides }));
  const config = (extra = {}) => ({
    network: 'regtest',
    ...ONLINE,
    vssUrl: null,
    mnemonic: KEYS.mnemonic,
    runtime,
    ...extra,
  });
  const names = () => runtime.calls.map((c) => c.name);
  const snapshots = () => idb.store(SNAPSHOTS);
  return { runtime, config, names, snapshots };
}

async function rejects(promise, code, pattern) {
  await assert.rejects(promise, (error) => {
    assert.ok(isEngineError(error, code), `${error?.code}: ${error?.message}`);
    assert.equal(error.operation, 'restoreBackup');
    assert.ok(!JSON.stringify(error).includes(PASSWORD));
    assert.ok(!String(error.message).includes(PASSWORD));
    if (pattern) assert.match(error.message, pattern);
    return true;
  });
}

const restore = (config, params = {}) =>
  RgbLibWeb.restoreBackup(
    { bytes: backupFile(), password: PASSWORD, ...params },
    config
  );

// ── tests ───────────────────────────────────────────────────────────────────

describe('RgbLibWeb.restoreBackup(): where', () => {
  for (const dataDir of [undefined, 'my-app', 'my-app/'])
    it(`restores at the key create() opens (dataDir ${dataDir ?? 'default'}); no scratch is left`, async () => {
      const { runtime, config, snapshots } = setup();
      const cfg = config(dataDir === undefined ? {} : { dataDir });
      await restore(cfg);
      const wallet = await RgbLibWeb.create(cfg);
      const [data, keys] = runtime.calls.find((c) => c.name === 'create').args;
      const key = keyOf(data.dataDir, keys.masterFingerprint);
      assert.deepEqual([...snapshots().keys()], [key]);
      assert.deepEqual(JSON.parse(snapshots().get(key)).assets, ['rgb:a']);
      await wallet.destroy();
    });

  it('a watch-only config (public keys) restores too, with no mnemonic', async () => {
    const { runtime, config, snapshots } = setup();
    const cfg = config();
    delete cfg.mnemonic;
    cfg.keys = {
      accountXpubVanilla: KEYS.accountXpubVanilla,
      accountXpubColored: KEYS.accountXpubColored,
      masterFingerprint: KEYS.masterFingerprint,
    };
    await restore(cfg);
    assert.ok(snapshots().has(`:memory:/${KEYS.masterFingerprint}`));
    assert.ok(!runtime.calls.some((c) => c.name === 'restoreKeys'));
    assert.ok(
      runtime.calls
        .filter((c) => c.name === 'load')
        .every((c) => c.args[2] === null),
      'loaded watch-only'
    );
  });

  it('keeps the checked bytes when the caller reuses a Buffer during restore', async () => {
    const { config, runtime, snapshots } = setup();
    const bytes = Buffer.from(backupFile());
    const load = runtime.Wallet.load;
    runtime.Wallet.load = async (...args) => {
      bytes.set(backupFile({ masterFingerprint: 'ffffffff' }));
      return load(...args);
    };
    await restore(config(), { bytes });
    assert.deepEqual(
      [...snapshots().keys()],
      [`:memory:/${KEYS.masterFingerprint}`]
    );
  });

  it('checks the backup in a scratch directory, then writes with the runtime', async () => {
    const { runtime, config } = setup();
    await restore(config({ dataDir: 'app' }));
    const dirs = runtime.calls
      .filter((c) => c.name === 'restoreBackup')
      .map((c) => c.args[0]);
    assert.equal(dirs.length, 2);
    assert.match(dirs[0], /^@utexo\/rgb-sdk-web:restore:[0-9a-f]{24}$/);
    assert.equal(dirs[1], 'app');
    assert.ok(runtime.calls.some((c) => c.name === 'loadFree'));
  });
});

describe('RgbLibWeb.restoreBackup(): the backup must belong to the config', () => {
  const cases = [
    [
      'master fingerprint',
      { masterFingerprint: 'ffffffff' },
      /fingerprint ffffffff/,
    ],
    [
      'network',
      { bitcoinNetwork: 'Testnet' },
      /Testnet wallet, this config is Regtest/,
    ],
    ['witness version', { witnessVersion: 'SegWitV0' }, /SegWitV0 wallet/],
    ['account keys', { accountXpubColored: 'tpubOther' }, /other account keys/],
  ];
  for (const [what, manifest, pattern] of cases)
    it(`another ${what} is INVALID_PARAMS and writes nothing`, async () => {
      const { config, snapshots } = setup();
      await rejects(
        restore(config(), { bytes: backupFile(manifest) }),
        'INVALID_PARAMS',
        pattern
      );
      assert.equal(snapshots().size, 0);
    });

  it('a different network in the config is checked against the backup', async () => {
    const { config, snapshots } = setup();
    await rejects(
      restore(
        config({
          network: 'testnet',
          indexerUrl: undefined,
          proxyEndpoint: undefined,
        })
      ),
      'INVALID_PARAMS',
      /Regtest wallet, this config is Testnet/
    );
    assert.equal(snapshots().size, 0);
  });

  // Address reuse (core U1, U3): a value the config gives is strict; left
  // out, the backup's value is kept and create() opens with it.
  for (const [option, field] of [
    ['reuseAddresses', 'addressReuseVanilla'],
    ['reuseColoredAddresses', 'addressReuseColoredAuto'],
  ]) {
    it(`a given ${option} that differs is WALLET_SETTING_MISMATCH and writes nothing`, async () => {
      const { config, snapshots } = setup();
      await assert.rejects(
        restore(config({ [option]: false }), {
          bytes: backupFile({ [field]: true }),
        }),
        (error) => {
          assert.ok(isEngineError(error, 'WALLET_SETTING_MISMATCH'));
          assert.equal(error.operation, 'restoreBackup');
          assert.deepEqual(
            [error.setting, error.expected, error.provided],
            [option, 'true', 'false']
          );
          assert.equal(findWalletSettingMismatch(error), error);
          return true;
        }
      );
      assert.equal(snapshots().size, 0);
    });

    it(`${option} left out keeps the backup's value`, async () => {
      const { config, snapshots } = setup();
      await restore(config(), { bytes: backupFile({ [field]: true }) });
      const saved = JSON.parse(
        snapshots().get(`:memory:/${KEYS.masterFingerprint}`)
      );
      assert.equal(saved.manifest[field], true);
    });
  }

  it('a backup with address reuse restores with reuseAddresses: true', async () => {
    const { config, snapshots } = setup();
    await restore(config({ reuseAddresses: true }), {
      bytes: backupFile({ addressReuseVanilla: true }),
    });
    assert.ok(snapshots().has(`:memory:/${KEYS.masterFingerprint}`));
  });

  it('a backup without the field (rgb-lib default false) refuses reuseAddresses: true', async () => {
    const { config, snapshots } = setup();
    await rejects(
      restore(config({ reuseAddresses: true }), {
        bytes: backupFile({ addressReuseVanilla: undefined }),
      }),
      'WALLET_SETTING_MISMATCH',
      /created with reuseAddresses: false, this call has true/
    );
    assert.equal(snapshots().size, 0);
  });

  it('a backup with colored address reuse restores with reuseColoredAddresses: true', async () => {
    const { config, snapshots } = setup();
    await restore(config({ reuseColoredAddresses: true }), {
      bytes: backupFile({ addressReuseColoredAuto: true }),
    });
    assert.ok(snapshots().has(`:memory:/${KEYS.masterFingerprint}`));
  });

  it('a given reuseAddresses: false refuses to overwrite a saved wallet with true', async () => {
    const { config, snapshots } = setup();
    const saved = JSON.stringify({
      manifest: { ...MANIFEST, addressReuseVanilla: true },
      assets: ['rgb:old'],
    });
    snapshots().set(`:memory:/${KEYS.masterFingerprint}`, saved);
    await rejects(
      restore(config({ reuseAddresses: false }), { overwrite: true }),
      'WALLET_SETTING_MISMATCH',
      /created with reuseAddresses: true, this call has false/
    );
    assert.equal(snapshots().get(`:memory:/${KEYS.masterFingerprint}`), saved);
  });

  it('reuseAddresses left out overwrites a saved wallet of another value', async () => {
    const { config, snapshots } = setup();
    snapshots().set(
      `:memory:/${KEYS.masterFingerprint}`,
      JSON.stringify({
        manifest: { ...MANIFEST, addressReuseVanilla: true },
        assets: ['rgb:old'],
      })
    );
    await restore(config(), { overwrite: true });
    const saved = JSON.parse(
      snapshots().get(`:memory:/${KEYS.masterFingerprint}`)
    );
    assert.deepEqual(saved.assets, ['rgb:a']);
  });
});

describe('RgbLibWeb.restoreBackup(): a wallet already saved there', () => {
  const OLD = JSON.stringify({ manifest: MANIFEST, assets: ['rgb:old'] });

  it('is refused with WALLET_INVALID_STATE, before any decryption', async () => {
    const { config, names, snapshots } = setup();
    snapshots().set(`:memory:/${KEYS.masterFingerprint}`, OLD);
    await rejects(restore(config()), 'WALLET_INVALID_STATE', /overwrite: true/);
    assert.equal(snapshots().get(`:memory:/${KEYS.masterFingerprint}`), OLD);
    assert.ok(!names().includes('restoreBackup'));
  });

  it('overwrite: true replaces it in one write; no scratch is left', async () => {
    const { config, names, snapshots } = setup();
    snapshots().set(`:memory:/${KEYS.masterFingerprint}`, OLD);
    snapshots().set(`other/${KEYS.masterFingerprint}`, OLD);
    await restore(config(), { overwrite: true });
    assert.deepEqual(
      JSON.parse(snapshots().get(`:memory:/${KEYS.masterFingerprint}`)).assets,
      ['rgb:a']
    );
    assert.equal(snapshots().get(`other/${KEYS.masterFingerprint}`), OLD);
    assert.equal(snapshots().size, 2);
    assert.equal(names().filter((n) => n === 'restoreBackup').length, 1);
  });

  it('overwrite: true with a mismatching backup keeps the old wallet', async () => {
    const { config, snapshots } = setup();
    snapshots().set(`:memory:/${KEYS.masterFingerprint}`, OLD);
    await rejects(
      restore(config(), {
        overwrite: true,
        bytes: backupFile({ bitcoinNetwork: 'Mainnet' }),
      }),
      'INVALID_PARAMS'
    );
    assert.equal(snapshots().get(`:memory:/${KEYS.masterFingerprint}`), OLD);
    assert.equal(snapshots().size, 1);
  });

  it('overwrite preserves a different wallet sharing the snapshot key', async () => {
    const { config, snapshots } = setup();
    const target = `:memory:/${KEYS.masterFingerprint}`;
    for (const other of [
      { bitcoinNetwork: 'Signet' },
      { witnessVersion: 'SegWitV0' },
      { accountXpubVanilla: 'other' },
    ]) {
      const old = JSON.stringify({ manifest: { ...MANIFEST, ...other } });
      snapshots().set(target, old);
      await rejects(
        restore(config(), { overwrite: true }),
        'INVALID_PARAMS',
        /saved wallet/
      );
      assert.deepEqual([...snapshots()], [[target, old]]);
    }
  });

  it('another wallet of the same data directory is no conflict', async () => {
    const { config, snapshots } = setup();
    snapshots().set(':memory:/0badf00d', OLD);
    await restore(config());
    assert.equal(snapshots().size, 2);
  });
});

describe('RgbLibWeb.restoreBackup(): VSS state', () => {
  const stateKey = `:memory:/${KEYS.masterFingerprint}/regtest`;

  it('marks an upload due, forgets the known versions and the error, and opens so', async () => {
    const { config } = setup({
      overrides: {
        backupStoreInfo: async () => ({
          backupExists: true,
          serverVersion: 7n,
          backupRequired: false,
          lastBackupError: null,
        }),
      },
    });
    // The state of a wallet that was in this profile before.
    idb.store(VSS_STATE).set(
      stateKey,
      JSON.stringify({
        pending: false,
        revision: 4,
        lastError: 'old failure',
        versions: { ['ab'.repeat(32)]: 7 },
      })
    );
    await restore(config({ vssUrl: LOCAL_VSS }));
    assert.deepEqual(JSON.parse(idb.store(VSS_STATE).get(stateKey)), {
      pending: true,
      revision: 5,
      lastError: null,
      versions: {},
    });
    const wallet = await RgbLibWeb.create(config({ vssUrl: LOCAL_VSS }));
    const info = await wallet.getVssBackupInfo();
    assert.equal(info.knownVersion, null);
    assert.equal(info.serverVersion, 7);
    assert.equal(info.backupRequired, true);
    assert.equal(info.lastBackupError, null);
    await wallet.destroy();
  });

  it('is written with VSS off too, so a later VSS config starts from it', async () => {
    const { config } = setup();
    await restore(config({ dataDir: ':memory:/' }));
    assert.equal(JSON.parse(idb.store(VSS_STATE).get(stateKey)).pending, true);
  });

  it('a failed state write undoes the wallet write', async () => {
    const { config, snapshots } = setup();
    const { open } = idb;
    idb.open = (name, version) => {
      if (name === VSS_STATE[0]) {
        const request = {
          onsuccess: null,
          onerror: null,
          error: new Error('quota'),
        };
        queueMicrotask(() => request.onerror?.());
        return request;
      }
      return open.call(idb, name, version);
    };
    await rejects(restore(config()), 'NATIVE_ERROR');
    assert.equal(snapshots().size, 0);
  });
});

describe('RgbLibWeb.restoreBackup(): errors', () => {
  it('a wrong password is INVALID_PARAMS and writes nothing', async () => {
    const { config, snapshots } = setup();
    await rejects(
      restore(config(), { password: 'not-it' }),
      'INVALID_PARAMS',
      /^Wrong backup password$/
    );
    assert.equal(snapshots().size, 0);
  });

  it('a damaged or beta.7 file is INVALID_PARAMS with a clear message', async () => {
    const { config, snapshots } = setup();
    await rejects(
      restore(config(), { bytes: new Uint8Array([1, 2, 3]) }),
      'INVALID_PARAMS',
      /damaged, not an exportBackup\(\) file, or made with @utexo\/rgb-lib-wasm 1\.0\.0-beta\.7 or older/
    );
    assert.equal(snapshots().size, 0);
  });

  it('argument and config errors reject before the runtime is used', async () => {
    const { runtime, config } = setup();
    const bad = [
      [
        { bytes: new Uint8Array(), password: PASSWORD },
        config(),
        'INVALID_CONFIG',
      ],
      [{ bytes: backupFile() }, config(), 'INVALID_CONFIG'],
      [
        { bytes: backupFile(), password: PASSWORD, overwrite: 'yes' },
        config(),
        'INVALID_PARAMS',
      ],
      [null, config(), 'INVALID_CONFIG'],
      [
        { bytes: backupFile(), password: PASSWORD },
        { network: 'regtest' },
        'INVALID_CONFIG',
      ],
    ];
    for (const [params, cfg, code] of bad)
      await assert.rejects(RgbLibWeb.restoreBackup(params, cfg), (error) => {
        assert.ok(
          isEngineError(error, code),
          `${error?.code}: ${error?.message}`
        );
        return true;
      });
    assert.deepEqual(runtime.calls, []);
  });

  it('public keys that do not match the mnemonic are INVALID_CONFIG', async () => {
    const { config, snapshots } = setup();
    const cfg = config();
    delete cfg.mnemonic;
    cfg.keys = {
      mnemonic: KEYS.mnemonic,
      accountXpubVanilla: 'tpubOther',
      accountXpubColored: KEYS.accountXpubColored,
      masterFingerprint: KEYS.masterFingerprint,
    };
    await rejects(restore(cfg), 'INVALID_CONFIG');
    assert.equal(snapshots().size, 0);
  });

  it('without IndexedDB it is UNSUPPORTED_CAPABILITY', async () => {
    const { config, names } = setup();
    delete globalThis.indexedDB;
    await rejects(restore(config()), 'UNSUPPORTED_CAPABILITY');
    assert.ok(!names().includes('restoreBackup'));
  });

  it('a runtime without the file restore is UNSUPPORTED_CAPABILITY', async () => {
    const { runtime, config } = setup();
    delete runtime.restoreBackup;
    await rejects(restore(config()), 'UNSUPPORTED_CAPABILITY');
  });
});

const realLocks = globalThis[REAL_LOCKS];

describe(
  'RgbLibWeb.restoreBackup(): Web Lock',
  { skip: !realLocks && 'no Web Locks API' },
  () => {
    it('locks the same snapshot across directory aliases and networks', async () => {
      navigator.locks = realLocks;
      try {
        const { config, snapshots } = setup();
        const open = await RgbLibWeb.create(config({ dataDir: 'app' }));
        try {
          for (const extra of [
            { dataDir: 'app/' },
            { dataDir: 'app', network: 'testnet' },
          ]) {
            await rejects(
              restore(config(extra), { overwrite: true }),
              'WALLET_STORAGE_IN_USE'
            );
          }
          assert.equal(snapshots().size, 0);
        } finally {
          await open.destroy();
        }
      } finally {
        navigator.locks = undefined;
      }
    });

    it('an open wallet is WALLET_STORAGE_IN_USE and nothing is written; after destroy() it restores', async () => {
      navigator.locks = realLocks;
      try {
        const { config, names, snapshots } = setup();
        const open = await RgbLibWeb.create(config());
        await rejects(
          restore(config(), { overwrite: true }),
          'WALLET_STORAGE_IN_USE'
        );
        assert.ok(!names().includes('restoreBackup'));
        assert.equal(snapshots().size, 0);
        await open.destroy();
        await restore(config(), { overwrite: true });
        assert.equal(snapshots().size, 1);
        // The restore released the lock: the wallet opens.
        const reopened = await RgbLibWeb.create(config());
        await reopened.destroy();
      } finally {
        navigator.locks = undefined;
      }
    });
  }
);

// ── address reuse on open and VSS restore (core U1, U3) ─────────────────────

const STORED = `:memory:/${KEYS.masterFingerprint}`;
const RUST_FIELDS = {
  addressReuseVanilla: 'address_reuse_vanilla',
  addressReuseColoredAuto: 'address_reuse_colored_auto',
};

/** rgb-lib's check of the fixed settings (offline.rs `check_settings_unchanged`). */
function mismatchOf(stored, requested) {
  for (const field of Object.keys(RUST_FIELDS)) {
    const expected = stored[field] ?? false;
    const provided = requested[field] ?? false;
    if (expected !== provided)
      return rgbLibError(
        'WalletSettingMismatch',
        `Wallet setting '${RUST_FIELDS[field]}' cannot be changed: the wallet was created with '${expected}', got '${provided}'`,
        {
          setting: RUST_FIELDS[field],
          expected: String(expected),
          provided: String(provided),
        }
      );
  }
  return undefined;
}

/**
 * `Wallet.create` as rgb-lib-wasm's `Wallet::new`: a stored snapshot with
 * other settings is refused before anything is written; a new one is saved.
 * `restoreFromStore` as `restore_from_snapshot`: a backup (`vssBackup`) of
 * other settings is refused and changes nothing; else it is saved.
 */
function withStoredSettings(runtime, vssBackup) {
  const snapshots = () => idb.store(SNAPSHOTS);
  const create = runtime.Wallet.create;
  let open;
  runtime.Wallet.create = async (data, keys) => {
    const key = keyOf(data.dataDir, keys.masterFingerprint);
    const value = snapshots().get(key);
    const requested = {
      addressReuseVanilla: data.addressReuseVanilla,
      addressReuseColoredAuto: data.addressReuseColoredAuto,
    };
    if (value !== undefined) {
      const error = mismatchOf(JSON.parse(value).manifest, requested);
      if (error) {
        runtime.calls.push({ name: 'createRefused', args: [requested] });
        throw error;
      }
    }
    const wallet = await create(data, keys);
    if (value === undefined)
      snapshots().set(
        key,
        JSON.stringify({ manifest: { ...MANIFEST, ...requested }, assets: [] })
      );
    open = { key, requested };
    return wallet;
  };
  runtime.wallet.restoreFromStore = async () => {
    runtime.calls.push({ name: 'restoreFromStore', args: [] });
    const error = mismatchOf(vssBackup.manifest, open.requested);
    if (error) throw error;
    snapshots().set(open.key, JSON.stringify(vssBackup));
  };
  return runtime;
}

function reuseSetup({ stored, vssBackup, overrides } = {}) {
  const env = setup({ overrides });
  withStoredSettings(
    env.runtime,
    vssBackup ?? { manifest: MANIFEST, assets: [] }
  );
  if (stored)
    env.snapshots().set(
      STORED,
      JSON.stringify({
        manifest: { ...MANIFEST, ...stored },
        assets: ['rgb:old'],
      })
    );
  // Every open attempt, refused or not, as [vanilla, colored].
  const creates = () =>
    env.runtime.calls
      .filter((c) => c.name === 'create' || c.name === 'createRefused')
      .map(({ args: [data] }) => [
        data.addressReuseVanilla,
        data.addressReuseColoredAuto,
      ]);
  return { ...env, creates };
}

describe('address reuse on open (core U1)', () => {
  it('a new wallet opens with false when the options are left out', async () => {
    const { config, creates } = reuseSetup();
    const wallet = await RgbLibWeb.create(config());
    assert.deepEqual(creates(), [[false, false]]);
    await wallet.destroy();
  });

  it('a stored wallet opens with its stored values when they are left out', async () => {
    const { config, creates, snapshots } = reuseSetup({
      stored: { addressReuseVanilla: true, addressReuseColoredAuto: true },
    });
    const before = snapshots().get(STORED);
    const wallet = await RgbLibWeb.create(config());
    // One refused attempt per setting; nothing written by the refusals.
    assert.deepEqual(creates(), [
      [false, false],
      [true, false],
      [true, true],
    ]);
    assert.equal(snapshots().get(STORED), before);
    await wallet.destroy();
  });

  it('a given value that differs is WALLET_SETTING_MISMATCH; a retry without it opens', async () => {
    const { config, snapshots, creates } = reuseSetup({
      stored: { addressReuseVanilla: true },
    });
    const before = snapshots().get(STORED);
    await assert.rejects(
      RgbLibWeb.create(config({ reuseAddresses: false })),
      (error) => {
        assert.ok(isEngineError(error, 'WALLET_SETTING_MISMATCH'));
        assert.equal(error.operation, 'init');
        assert.deepEqual(
          [error.setting, error.expected, error.provided],
          ['reuseAddresses', 'true', 'false']
        );
        assert.equal(error.cause.code, 'WalletSettingMismatch');
        return true;
      }
    );
    // The refused open left the wallet as it was and released its lock.
    assert.equal(snapshots().get(STORED), before);
    assert.deepEqual(creates(), [[false, false]]);
    const wallet = await RgbLibWeb.create(config());
    assert.deepEqual(creates().at(-1), [true, false]);
    await wallet.destroy();
    const strict = await RgbLibWeb.create(config({ reuseAddresses: true }));
    await strict.destroy();
  });

  it('a file restore left out opens with the backup value', async () => {
    const { config, creates } = reuseSetup();
    await restore(config(), {
      bytes: backupFile({ addressReuseVanilla: true }),
    });
    const wallet = await RgbLibWeb.create(config());
    assert.deepEqual(creates().at(-1), [true, false]);
    await wallet.destroy();
  });
});

/** Where the VSS restore keeps the previous snapshot (snapshots.ts `stashKey`). */
const STASH = `\u0000rgb-sdk-web/vss-restore/${STORED}`;

describe('address reuse on restoreFromVss (core U1)', () => {
  const VSS_BACKUP = {
    manifest: { ...MANIFEST, addressReuseVanilla: true },
    assets: ['rgb:vss'],
  };
  const vssConfig = (config, extra = {}) =>
    config({ vssUrl: LOCAL_VSS, ...extra });

  it("left out: the wallet reopens with the backup's value and restores", async () => {
    const { config, creates, snapshots, names } = reuseSetup({
      vssBackup: VSS_BACKUP,
    });
    const wallet = await RgbLibWeb.create(vssConfig(config));
    await wallet.restoreFromVss({ overwrite: true });
    assert.deepEqual(creates(), [
      [false, false],
      [true, false],
    ]);
    assert.equal(names().filter((n) => n === 'restoreFromStore').length, 2);
    assert.deepEqual(JSON.parse(snapshots().get(STORED)), VSS_BACKUP);
    // The reopened wallet is the engine's wallet.
    assert.ok(Array.isArray((await wallet.listAssets()).nia));
    await wallet.destroy();
    // The previous wallet's stash is gone once the restore succeeded.
    assert.equal(snapshots().get(STASH), undefined);
    // And it opens with the backup's value from now on.
    const again = await RgbLibWeb.create(vssConfig(config));
    assert.deepEqual(creates().at(-1), [true, false]);
    await again.destroy();
  });

  it('given: WALLET_SETTING_MISMATCH, and the wallet stays as it was', async () => {
    const { config, creates, snapshots } = reuseSetup({
      vssBackup: VSS_BACKUP,
    });
    const wallet = await RgbLibWeb.create(
      vssConfig(config, { reuseAddresses: false })
    );
    const before = snapshots().get(STORED);
    await assert.rejects(
      wallet.restoreFromVss({ overwrite: true }),
      (error) => {
        assert.ok(isEngineError(error, 'WALLET_SETTING_MISMATCH'));
        assert.equal(error.operation, 'restoreFromVss');
        assert.deepEqual(
          [error.setting, error.expected, error.provided],
          ['reuseAddresses', 'true', 'false']
        );
        return true;
      }
    );
    assert.equal(snapshots().get(STORED), before);
    assert.deepEqual(creates(), [[false, false]]);
    assert.ok(Array.isArray((await wallet.listAssets()).nia));
    await wallet.destroy();
  });

  it('a failure after the reopen puts the old wallet back and reopens it', async () => {
    const { config, runtime, creates, snapshots } = reuseSetup({
      vssBackup: VSS_BACKUP,
    });
    const wallet = await RgbLibWeb.create(vssConfig(config));
    const before = snapshots().get(STORED);
    const restoreFromStore = runtime.wallet.restoreFromStore;
    let calls = 0;
    runtime.wallet.restoreFromStore = async () => {
      calls += 1;
      if (calls === 2)
        throw rgbLibError('BackupStoreError', 'Backup store error: down', {
          details: 'down',
        });
      return restoreFromStore();
    };
    await assert.rejects(wallet.restoreFromVss({ overwrite: true }), (error) =>
      isEngineError(error)
    );
    assert.equal(snapshots().get(STORED), before);
    assert.deepEqual(creates(), [
      [false, false],
      [true, false],
      [false, false],
    ]);
    assert.equal(snapshots().get(STASH), undefined);
    assert.ok(Array.isArray((await wallet.listAssets()).nia));
    await wallet.destroy();
  });
  it('a tab closed mid-restore loses nothing: the next open puts the previous wallet back', async () => {
    const { config, runtime, snapshots, names } = reuseSetup({
      vssBackup: VSS_BACKUP,
    });
    const wallet = await RgbLibWeb.create(vssConfig(config));
    const before = snapshots().get(STORED);
    const restoreFromStore = runtime.wallet.restoreFromStore;
    let calls = 0;
    // The second restore (after the reopen) never ends: the tab is closed.
    runtime.wallet.restoreFromStore = async () => {
      calls += 1;
      if (calls === 2) return new Promise(() => {});
      return restoreFromStore();
    };
    void wallet.restoreFromVss({ overwrite: true }).catch(() => {});
    for (let i = 0; i < 200 && calls < 2; i++)
      await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(calls, 2);
    // The previous state is in IndexedDB, not only in memory.
    assert.equal(snapshots().get(STASH), before);
    assert.notEqual(snapshots().get(STORED), before);
    // A new page opens the wallet: the stash goes back first.
    runtime.wallet.restoreFromStore = restoreFromStore;
    const reopened = await RgbLibWeb.create(vssConfig(config));
    assert.equal(snapshots().get(STORED), before);
    assert.equal(snapshots().get(STASH), undefined);
    assert.ok(names().includes('restoreFromStore'));
    await reopened.destroy();
  });
});
