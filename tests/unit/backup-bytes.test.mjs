// Byte backup (BackupExportApi, BackupRestoreApi, ADR-0003 B3): exportBackup() and
// restoreBackup() and the restore window between init() and the first
// connection.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { KEYS, createFakeRuntime } from '../fake-rgb-lib-wasm.mjs';

const ONLINE = {
  indexerUrl: 'http://127.0.0.1:3002',
  proxyEndpoint: 'rpc://127.0.0.1:3000/json-rpc',
};
const WATCH_ONLY = {
  accountXpubVanilla: KEYS.accountXpubVanilla,
  accountXpubColored: KEYS.accountXpubColored,
  masterFingerprint: KEYS.masterFingerprint,
};
/** A fresh wallet: nothing local that a restore would replace. */
const EMPTY = {
  listAssets: () => ({ nia: [], ifa: [], bfa: [] }),
  listTransfers: () => [],
  listUnspents: () => [],
  listTransactions: () => [],
};
const BYTES = () => new Uint8Array([1, 2, 3, 4]);

function create({ keys = KEYS.mnemonic, ...fake } = {}) {
  const runtime = createFakeRuntime(fake);
  const engine = new RgbLibWeb({
    network: 'regtest',
    ...ONLINE,
    vssUrl: null,
    keys,
    runtime,
  });
  const names = () => runtime.calls.map((c) => c.name);
  const args = (name) => runtime.calls.filter((c) => c.name === name);
  return { engine, runtime, names, args };
}

async function ready(options) {
  const env = create(options);
  await env.engine.init();
  return env;
}

async function rejects(promise, code, password) {
  await assert.rejects(promise, (error) => {
    assert.ok(isEngineError(error, code), `${error?.code}: ${error?.message}`);
    if (password) assert.ok(!JSON.stringify(error).includes(password));
    return true;
  });
}

describe('exportBackup()', () => {
  it('returns the runtime bytes, saved first, without connecting', async () => {
    const { engine, names, args } = await ready();
    const bytes = await engine.exportBackup({ password: 'pw' });
    assert.ok(bytes instanceof Uint8Array);
    assert.equal(new TextDecoder().decode(bytes), 'backup:pw');
    assert.deepEqual(args('backup')[0].args, ['pw']);
    const calls = names();
    assert.ok(calls.indexOf('backup') < calls.lastIndexOf('flush'));
    assert.ok(!calls.includes('goOnline'));
  });

  it('returns a copy the caller owns', async () => {
    const source = new Uint8Array([9, 9]);
    const { engine } = await ready({ overrides: { backup: () => source } });
    const bytes = await engine.exportBackup({ password: 'pw' });
    bytes[0] = 0;
    assert.equal(source[0], 9);
  });

  it('works on a watch-only wallet', async () => {
    const { engine } = await ready({ keys: WATCH_ONLY });
    assert.ok((await engine.exportBackup({ password: 'pw' })).length > 0);
  });

  for (const params of [undefined, 'pw', {}, { password: '' }, { password: 1 }])
    it(`refuses ${JSON.stringify(params)} with INVALID_CONFIG before any call`, async () => {
      const { engine, names } = create();
      await rejects(engine.exportBackup(params), 'INVALID_CONFIG');
      assert.deepEqual(names(), []);
    });

  for (const value of [[1, 2], new Uint8Array(0), 'bytes'])
    it(`rejects a runtime value of ${JSON.stringify(value)}`, async () => {
      const { engine } = await ready({ overrides: { backup: () => value } });
      await rejects(
        engine.exportBackup({ password: 'pw' }),
        'INVALID_NATIVE_RESPONSE'
      );
    });

  it('is not a mutation: no automatic upload', async () => {
    const runtime = createFakeRuntime();
    const engine = new RgbLibWeb({
      network: 'regtest',
      ...ONLINE,
      keys: KEYS.mnemonic,
      runtime,
    });
    await engine.init();
    await engine.exportBackup({ password: 'pw' });
    await engine.getAddress();
    assert.ok(!runtime.calls.some((c) => c.name === 'ensureInitialBackup'));
  });
});

describe('restoreBackup()', () => {
  // rgb-lib-wasm 1.0.0-beta.8 restores a backup file only into a data
  // directory without the wallet, and opening the wallet saved it there: the
  // restore is unsupported once the params and the local data are checked.
  it('is UNSUPPORTED_CAPABILITY on an empty wallet, with no restore and no connection', async () => {
    const { engine, names } = await ready({ overrides: EMPTY });
    await rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'secret-pw' }),
      'UNSUPPORTED_CAPABILITY',
      'secret-pw'
    );
    // The message names the way that works.
    await assert.rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'pw' }),
      /RgbLibWeb\.restoreBackup\(\{ bytes, password \}, config\)/
    );
    assert.ok(names().includes('listAssets'), 'local data checked first');
    assert.ok(!names().includes('restoreBackup'));
    assert.ok(!names().includes('goOnline'));
    assert.ok(!names().includes('free'));
  });

  for (const source of Object.keys(EMPTY))
    it(`refuses local data (${source}) without overwrite`, async () => {
      const { [source]: _kept, ...others } = EMPTY;
      const { engine, names } = await ready({ overrides: others });
      await rejects(
        engine.restoreBackup({ bytes: BYTES(), password: 'pw' }),
        'WALLET_INVALID_STATE'
      );
      assert.ok(!names().includes('restoreBackup'));
    });

  it('overwrite: true skips the local-data check, then is unsupported', async () => {
    const { engine, names } = await ready();
    await rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'pw', overwrite: true }),
      'UNSUPPORTED_CAPABILITY'
    );
    assert.ok(!names().includes('listAssets'), 'no local-data check');
  });

  it('rejects after unlock(), with no wallet call', async () => {
    const { engine, names } = await ready({ overrides: EMPTY });
    await engine.unlock();
    const before = names().length;
    await rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'pw' }),
      'WALLET_INVALID_STATE'
    );
    assert.deepEqual(names().slice(before), []);
  });

  it('rejects when unlock() was called first, without awaiting', async () => {
    const { engine, names } = await ready({ overrides: EMPTY });
    const unlocking = engine.unlock();
    await rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'pw' }),
      'WALLET_INVALID_STATE'
    );
    await unlocking;
    assert.ok(!names().includes('restoreBackup'));
  });

  it('before init() rejects with WALLET_NOT_INITIALIZED', async () => {
    const { engine } = create({ overrides: EMPTY });
    await rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'pw' }),
      'WALLET_NOT_INITIALIZED'
    );
  });

  it('is unsupported on a watch-only wallet too', async () => {
    const { engine } = await ready({ keys: WATCH_ONLY, overrides: EMPTY });
    await rejects(
      engine.restoreBackup({ bytes: BYTES(), password: 'pw' }),
      'UNSUPPORTED_CAPABILITY'
    );
  });

  const invalid = [
    ['no params', undefined, 'INVALID_CONFIG'],
    ['bytes as an array', { bytes: [1, 2], password: 'pw' }, 'INVALID_CONFIG'],
    [
      'empty bytes',
      { bytes: new Uint8Array(0), password: 'pw' },
      'INVALID_CONFIG',
    ],
    ['no password', { bytes: BYTES() }, 'INVALID_CONFIG'],
    ['an empty password', { bytes: BYTES(), password: '' }, 'INVALID_CONFIG'],
    [
      'overwrite that is not a boolean',
      { bytes: BYTES(), password: 'pw', overwrite: 'yes' },
      'INVALID_PARAMS',
    ],
  ];
  for (const [label, params, code] of invalid)
    it(`refuses ${label} with ${code} before any call`, async () => {
      const { engine, names } = create();
      await rejects(engine.restoreBackup(params), code);
      assert.deepEqual(names(), []);
    });
});
