/**
 * Scenario E — persistence in the browser: the wallet state lives in
 * IndexedDB under (dataDir, fingerprint, network). Reopening the same wallet
 * in the same browser profile sees its assets and UTXOs; the same mnemonic in
 * an empty profile does not. A byte backup (`exportBackup()`) restores into
 * a new profile with the static `RgbLibWeb.restoreBackup(params, config)`
 * before `create()` (ADR-0003 B3).
 */
import { test, expect } from '@playwright/test';
import { report } from '@utexo/rgb-sdk-core/conformance';
import {
  RESTORE_UTXOS,
  checkAfterRestore,
  prepareRestoreCheck,
} from './after-restore.mjs';
import {
  bootWallet,
  fundAndCreateUtxos,
  openHarness,
  scall,
  scallError,
  wcall,
  wcallError,
  wirePageLogging,
} from './client.mjs';
import { STAND } from './stand.mjs';

/** A valid mnemonic of another wallet (another master fingerprint). */
const OTHER_MNEMONIC =
  'legal winner thank year wave sausage worth useful legal winner thank yellow';

/** The keys of rgb-lib-wasm's wallet snapshots in the page's profile. */
function snapshotKeys(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('rgb_lib_wallet', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const keys = db
            .transaction('snapshots', 'readonly')
            .objectStore('snapshots')
            .getAllKeys();
          keys.onsuccess = () => {
            db.close();
            resolve(keys.result);
          };
          keys.onerror = () => reject(keys.error);
        };
      })
  );
}

/** Everything a restore must bring back, read without a connection. */
async function localState(page, assetId) {
  return {
    assets: (await wcall(page, 'listAssets')).nia.map((a) => a.assetId),
    balance: await wcall(page, 'getAssetBalance', assetId),
    btc: await wcall(page, 'getBtcBalance', { skipSync: true }),
    unspents: (await wcall(page, 'listUnspents', { skipSync: true })).length,
    transfers: (await wcall(page, 'listTransfers', assetId)).length,
  };
}

test('E: state survives destroy and a page reload; an empty profile starts empty', async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const fresh = await browser.newContext();
  try {
    const page = await ctx.newPage();
    wirePageLogging(page);
    // New addresses (not the default) so the address index shows the state.
    const boot = await bootWallet(page, { reuseAddresses: false });
    await fundAndCreateUtxos(page, 3);
    const { assetId } = await wcall(page, 'issueAssetNia', {
      ticker: 'E2EP',
      name: 'E2E Persisted',
      precision: 0,
      amounts: [42],
    });
    const lastAddress = await wcall(page, 'getAddress');
    await wcall(page, 'destroy');

    // Same profile: reload the page, open the same wallet.
    await page.reload();
    await bootWallet(page, {
      mnemonic: boot.mnemonic,
      dataDir: boot.dataDir,
      unlock: false,
      reuseAddresses: false,
    });
    const assets = await wcall(page, 'listAssets');
    report('reopened: listAssets', assets);
    expect((assets.nia ?? []).map((a) => a.assetId)).toContain(assetId);
    expect((await wcall(page, 'getAssetBalance', assetId)).settled).toBe(42);
    const unspents = await wcall(page, 'listUnspents', { skipSync: true });
    expect(
      unspents.filter((u) => u.utxo.colorable).length
    ).toBeGreaterThanOrEqual(3);
    // The address index was persisted too: no address is handed out twice.
    expect(await wcall(page, 'getAddress')).not.toBe(lastAddress);
    await wcall(page, 'destroy');

    // Empty profile, same mnemonic and dataDir: nothing local to read.
    const other = await fresh.newPage();
    wirePageLogging(other);
    await bootWallet(other, {
      mnemonic: boot.mnemonic,
      dataDir: boot.dataDir,
      unlock: false,
    });
    const empty = await wcall(other, 'listAssets');
    report('empty profile: listAssets', empty);
    expect((empty.nia ?? []).length).toBe(0);
  } finally {
    await ctx.close();
    await fresh.close();
  }
});

test('E: a byte backup restores into a new profile with RgbLibWeb.restoreBackup(), and the wallet works', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const ctx = await browser.newContext();
  const fresh = await browser.newContext();
  try {
    const page = await ctx.newPage();
    wirePageLogging(page);
    const boot = await bootWallet(page);
    await fundAndCreateUtxos(page, RESTORE_UTXOS);
    const { assetId } = await wcall(page, 'issueAssetNia', {
      ticker: 'E2EB',
      name: 'E2E Backup',
      precision: 0,
      amounts: [77],
    });
    const check = await prepareRestoreCheck(page, assetId);
    const before = await localState(page, assetId);
    const backup = await wcall(page, 'exportBackup', { password: 'e2e-pw' });
    expect(backup.$bytes.length).toBeGreaterThan(0);
    await wcall(page, 'destroy');

    // A new profile, the config create() gets.
    const other = await fresh.newPage();
    wirePageLogging(other);
    await openHarness(other);
    const config = {
      network: 'regtest',
      mnemonic: boot.mnemonic,
      dataDir: boot.dataDir,
      vssUrl: null,
    };
    const wrong = await scallError(
      other,
      'restoreBackup',
      { bytes: backup, password: 'not-it' },
      config
    );
    expect(wrong.code).toBe('INVALID_PARAMS');
    expect(JSON.stringify(wrong.detail)).not.toContain('not-it');
    const broken = await scallError(
      other,
      'restoreBackup',
      { bytes: { $bytes: [1, 2, 3] }, password: 'e2e-pw' },
      config
    );
    expect(broken.code).toBe('INVALID_PARAMS');
    expect(broken.message).toContain('1.0.0-beta.7 or older');
    const foreign = await scallError(
      other,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw' },
      { ...config, mnemonic: OTHER_MNEMONIC }
    );
    expect(foreign.code).toBe('INVALID_PARAMS');
    expect(foreign.message).toContain('belongs to another wallet');

    await scall(
      other,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw' },
      config
    );
    // The scratch restore is gone: only the wallet is in rgb-lib's store.
    expect(await snapshotKeys(other)).toEqual([
      expect.stringMatching(new RegExp(`^${boot.dataDir}/[0-9a-f]{8}$`)),
    ]);
    // Now the profile has the wallet: a second restore needs overwrite.
    const again = await scallError(
      other,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw' },
      config
    );
    expect(again.code).toBe('WALLET_INVALID_STATE');

    await bootWallet(other, { ...config, unlock: false });
    const after = await localState(other, assetId);
    report('restored from bytes', after);
    expect(after).toEqual(before);
    // An open wallet cannot restore into itself: the static method is the way.
    const instance = await wcallError(other, 'restoreBackup', {
      bytes: backup,
      password: 'e2e-pw',
      overwrite: true,
    });
    expect(instance.code).toBe('UNSUPPORTED_CAPABILITY');
    expect(instance.message).toContain('RgbLibWeb.restoreBackup(');
    // While it is open, even overwrite is refused.
    const open = await scallError(
      other,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw', overwrite: true },
      config
    );
    expect(open.code).toBe('WALLET_STORAGE_IN_USE');
    await wcall(other, 'destroy');

    // overwrite: true over the restored wallet, then a reload still has it.
    await openHarness(other);
    await scall(
      other,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw', overwrite: true },
      config
    );
    await other.reload();
    await bootWallet(other, { ...config, unlock: false });
    expect(await localState(other, assetId)).toEqual(before);
    await wcall(other, 'unlock', {
      indexerUrl: STAND.indexerUrl,
      proxyEndpoint: STAND.proxyEndpoint,
    });
    expect((await wcall(other, 'getAssetBalance', assetId)).settled).toBe(77);

    const { mnemonic, dataDir } = boot;
    await checkAfterRestore(browser, other, { mnemonic, dataDir }, check);
    await wcall(other, 'destroy');
  } finally {
    await ctx.close();
    await fresh.close();
  }
});

test('E: a wallet open in one tab is WALLET_STORAGE_IN_USE in another until destroyed', async ({
  browser,
}) => {
  // One context is one browser profile: its tabs share IndexedDB and Web Locks.
  const context = await browser.newContext();
  try {
    const [one, two] = [await context.newPage(), await context.newPage()];
    wirePageLogging(one);
    wirePageLogging(two);
    const opened = await bootWallet(one, { unlock: false });
    const refused = await bootWallet(two, { ...opened, unlock: false }).then(
      () => undefined,
      (error) => error
    );
    report('second tab', refused?.detail);
    expect(refused?.code).toBe('WALLET_STORAGE_IN_USE');
    // Another data directory is another wallet.
    await bootWallet(two, {
      mnemonic: opened.mnemonic,
      dataDir: `${opened.dataDir}-other`,
      unlock: false,
    });
    await wcall(two, 'destroy');
    await wcall(one, 'destroy');
    await bootWallet(two, { ...opened, unlock: false });
    expect(await wcall(two, 'isDisposed')).toBe(false);
    await wcall(two, 'destroy');
  } finally {
    await context.close();
  }
});
