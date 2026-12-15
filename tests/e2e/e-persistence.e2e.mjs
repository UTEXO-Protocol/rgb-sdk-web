/**
 * Scenario E — persistence in the browser: the wallet state lives in
 * IndexedDB under (dataDir, fingerprint, network). Reopening the same wallet
 * in the same browser profile sees its assets and UTXOs; the same mnemonic in
 * an empty profile does not. `exportBackup()` works; `restoreBackup()` from
 * bytes is UNSUPPORTED_CAPABILITY on rgb-lib-wasm 1.0.0-beta.8 (ADR-0003 B3).
 */
import { test, expect } from '@playwright/test';
import { report } from '@utexo/rgb-sdk-core/conformance';
import {
  bootWallet,
  fundAndCreateUtxos,
  wcall,
  wcallError,
  wirePageLogging,
} from './client.mjs';

test('E: state survives destroy and a page reload; an empty profile starts empty', async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const fresh = await browser.newContext();
  try {
    const page = await ctx.newPage();
    wirePageLogging(page);
    const boot = await bootWallet(page);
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

test('E: a byte backup is exported; restoreBackup() is UNSUPPORTED_CAPABILITY on rgb-lib-wasm 1.0.0-beta.8', async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const fresh = await browser.newContext();
  try {
    const page = await ctx.newPage();
    wirePageLogging(page);
    const boot = await bootWallet(page);
    await fundAndCreateUtxos(page, 1);
    const { assetId } = await wcall(page, 'issueAssetNia', {
      ticker: 'E2EB',
      name: 'E2E Backup',
      precision: 0,
      amounts: [77],
    });
    const backup = await wcall(page, 'exportBackup', { password: 'e2e-pw' });
    expect(backup.$bytes.length).toBeGreaterThan(0);
    // With local data the restore is refused before anything else.
    const local = await wcallError(page, 'restoreBackup', {
      bytes: backup,
      password: 'e2e-pw',
    });
    expect(local.code).toBe('WALLET_INVALID_STATE');
    await wcall(page, 'destroy');

    // Empty profile, same mnemonic: the engine cannot restore bytes, since
    // rgb-lib-wasm 1.0.0-beta.8 removed the restore into an open wallet.
    const other = await fresh.newPage();
    wirePageLogging(other);
    await bootWallet(other, {
      mnemonic: boot.mnemonic,
      dataDir: boot.dataDir,
      unlock: false,
    });
    const refused = await wcallError(other, 'restoreBackup', {
      bytes: backup,
      password: 'e2e-pw',
    });
    report('restoreBackup from bytes', refused);
    expect(refused.code).toBe('UNSUPPORTED_CAPABILITY');
    expect(JSON.stringify(refused)).not.toContain('e2e-pw');
    // Argument checks still run first.
    const empty = await wcallError(other, 'restoreBackup', {
      bytes: { $bytes: [] },
      password: 'e2e-pw',
    });
    expect(empty.code).toBe('INVALID_CONFIG');
    // Nothing changed: the wallet is still empty.
    expect(
      (await wcall(other, 'listAssets')).nia.map((x) => x.assetId)
    ).not.toContain(assetId);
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
