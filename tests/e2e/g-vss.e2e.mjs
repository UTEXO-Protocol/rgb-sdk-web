/**
 * Scenario G — VSS backup and restore against a real VSS server (ADR-0003
 * B4). The local server (lightningdevkit/vss-server, sigs auth) listens on
 * RGB_E2E_VSS_PORT (default 8181); the e2e server proxies `/vss/*` to it,
 * because it sends no CORS headers. Skipped when the server is not up.
 *
 *   docker start rgb-lightning-node-8777d71-vss-postgres-1 \
 *                rgb-lightning-node-8777d71-vss-server-1
 */
import { test, expect } from '@playwright/test';
import {
  deriveVssSigningKeyFromMnemonic,
  generateKeys,
  getBackupStoreId,
} from '@utexo/rgb-sdk-core';
import { report } from '@utexo/rgb-sdk-core/conformance';
import {
  RESTORE_UTXOS,
  checkAfterRestore,
  prepareRestoreCheck,
} from './after-restore.mjs';
import { STAND } from './stand.mjs';
import {
  bootWallet,
  fundAndCreateUtxos,
  wcall,
  wcallError,
  wirePageLogging,
} from './client.mjs';

const VSS_PORT = Number(process.env.RGB_E2E_VSS_PORT ?? 8181);
const PAGE_PORT = Number(process.env.RGB_E2E_PORT ?? 5180);
/** Same origin as the page: the e2e server proxies it. */
const VSS_URL = `http://127.0.0.1:${PAGE_PORT}/vss`;

/** A sigs-auth VSS server answers 401 to a call without a token. */
async function vssUp() {
  try {
    const res = await fetch(`http://127.0.0.1:${VSS_PORT}/vss/getObject`, {
      method: 'POST',
      signal: AbortSignal.timeout(3000),
    });
    return res.status === 401;
  } catch {
    return false;
  }
}

/** Everything a restore must bring back, read without a connection. */
async function walletState(page, assetId) {
  return {
    assets: (await wcall(page, 'listAssets')).nia.map((a) => a.assetId),
    balance: await wcall(page, 'getAssetBalance', assetId),
    btc: await wcall(page, 'getBtcBalance', { skipSync: true }),
    unspents: (await wcall(page, 'listUnspents', { skipSync: true })).length,
    transfers: (await wcall(page, 'listTransfers', assetId)).length,
  };
}

/** A funded wallet with one issued asset, backed up to the server. */
async function backedUpWallet(page, ticker, utxos = 3) {
  const boot = await bootWallet(page, { vssUrl: VSS_URL });
  await fundAndCreateUtxos(page, utxos);
  const { assetId } = await wcall(page, 'issueAssetNia', {
    ticker,
    name: `E2E ${ticker}`,
    precision: 0,
    amounts: [55],
  });
  // The automatic uploads already ran; this is an explicit checkpoint.
  const version = await wcall(page, 'backupToVss');
  expect(Number.isSafeInteger(version) && version > 0).toBe(true);
  return { ...boot, assetId, version };
}

test.beforeEach(async () => {
  test.skip(!(await vssUp()), `no VSS server on 127.0.0.1:${VSS_PORT}`);
});

test('G: a wallet backed up to VSS restores into an empty profile, and it works', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const ctx = await browser.newContext();
  const fresh = await browser.newContext();
  try {
    const page = await ctx.newPage();
    wirePageLogging(page);
    const source = await backedUpWallet(page, 'E2EV', RESTORE_UTXOS);
    const check = await prepareRestoreCheck(page, source.assetId);
    await wcall(page, 'backupToVss');
    const before = await walletState(page, source.assetId);
    await wcall(page, 'destroy');

    // New device: same mnemonic, empty profile, restore before connecting.
    const other = await fresh.newPage();
    wirePageLogging(other);
    await bootWallet(other, {
      mnemonic: source.mnemonic,
      dataDir: source.dataDir,
      vssUrl: VSS_URL,
      unlock: false,
    });
    expect((await wcall(other, 'listAssets')).nia.length).toBe(0);
    await wcall(other, 'restoreFromVss');
    const after = await walletState(other, source.assetId);
    report('restored from VSS', after);
    expect(after).toEqual(before);

    // Saved: a reload of the new profile still has it, and it connects.
    await wcall(other, 'destroy');
    await other.reload();
    await bootWallet(other, {
      mnemonic: source.mnemonic,
      dataDir: source.dataDir,
      vssUrl: VSS_URL,
    });
    expect(
      (await wcall(other, 'getAssetBalance', source.assetId)).settled
    ).toBe(55);
    const late = await wcallError(other, 'restoreFromVss');
    expect(late.code).toBe('WALLET_INVALID_STATE');

    const { mnemonic, dataDir } = source;
    await checkAfterRestore(
      browser,
      other,
      { mnemonic, dataDir, vssUrl: VSS_URL },
      check
    );
    await wcall(other, 'destroy');
  } finally {
    await ctx.close();
    await fresh.close();
  }
});

test('G: a new device that skips the restore does not overwrite the server copy', async ({
  browser,
}) => {
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const ctxC = await browser.newContext();
  try {
    const a = await ctxA.newPage();
    wirePageLogging(a);
    const source = await backedUpWallet(a, 'E2EH');
    await wcall(a, 'destroy');

    // Device B: same mnemonic, no restore, connects and mutates.
    const b = await ctxB.newPage();
    wirePageLogging(b);
    const warnings = [];
    b.on('console', (m) => {
      if (m.type() === 'warning') warnings.push(m.text());
    });
    await bootWallet(b, { mnemonic: source.mnemonic, vssUrl: VSS_URL });
    // A mutation that queues an automatic upload; B has no RGB state, so an
    // upload would replace A's asset with nothing.
    await wcall(b, 'refreshWallet');
    // destroy() waits for any queued upload, so a held one would show here.
    await wcall(b, 'destroy');
    expect(warnings.some((w) => w.includes('was not restored'))).toBe(true);

    // Device C restores: it gets A's state, not B's.
    const c = await ctxC.newPage();
    wirePageLogging(c);
    await bootWallet(c, {
      mnemonic: source.mnemonic,
      vssUrl: VSS_URL,
      unlock: false,
    });
    await wcall(c, 'restoreFromVss');
    const restored = await wcall(c, 'listAssets');
    expect(restored.nia.map((x) => x.assetId)).toEqual([source.assetId]);
    await wcall(c, 'destroy');
  } finally {
    await ctxA.close();
    await ctxB.close();
    await ctxC.close();
  }
});

test('G: a backup in the pre-beta.18 store restores, and new uploads go to the own store', async ({
  browser,
}) => {
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  try {
    // Device A writes where derived identities wrote before beta.18.
    const { mnemonic, masterFingerprint } = await generateKeys('regtest');
    const a = await ctxA.newPage();
    wirePageLogging(a);
    await bootWallet(a, {
      mnemonic,
      vss: {
        serverUrl: VSS_URL,
        storeId: getBackupStoreId(masterFingerprint),
        signingKey: deriveVssSigningKeyFromMnemonic(mnemonic),
      },
    });
    await fundAndCreateUtxos(a, 2);
    const { assetId } = await wcall(a, 'issueAssetNia', {
      ticker: 'E2EL',
      name: 'E2E Legacy',
      precision: 0,
      amounts: [21],
    });
    await wcall(a, 'backupToVss');
    await wcall(a, 'destroy');

    // Device B: derived identity; its own store is empty.
    const b = await ctxB.newPage();
    wirePageLogging(b);
    await bootWallet(b, { mnemonic, vssUrl: VSS_URL, unlock: false });
    expect((await wcall(b, 'getVssBackupInfo')).backupExists).toBe(false);
    await wcall(b, 'restoreFromVss');
    const restored = await wcall(b, 'listAssets');
    expect(restored.nia.map((x) => x.assetId)).toEqual([assetId]);
    // Still pointed at its own store: it is empty until the first upload.
    expect((await wcall(b, 'getVssBackupInfo')).backupExists).toBe(false);
    const version = await wcall(b, 'backupToVss');
    expect(version).toBeGreaterThan(0);
    expect((await wcall(b, 'getVssBackupInfo')).backupExists).toBe(true);
    report('legacy VSS store', { restored: assetId, newStoreVersion: version });
    await wcall(b, 'destroy');
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
});

test('G: a backup made with the phrase key restores, and the first upload uses the seed key', async ({
  browser,
}) => {
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  try {
    // Device A, before the seed key: its own store, the key from the phrase.
    const { mnemonic, masterFingerprint } = await generateKeys('regtest');
    const a = await ctxA.newPage();
    wirePageLogging(a);
    await bootWallet(a, {
      mnemonic,
      vss: {
        serverUrl: VSS_URL,
        storeId: `wallet_${masterFingerprint}_regtest_taproot_web`,
        signingKey: deriveVssSigningKeyFromMnemonic(mnemonic),
      },
    });
    await fundAndCreateUtxos(a, 2);
    const { assetId } = await wcall(a, 'issueAssetNia', {
      ticker: 'E2EP',
      name: 'E2E Phrase Key',
      precision: 0,
      amounts: [8],
    });
    await wcall(a, 'backupToVss');
    await wcall(a, 'destroy');

    // Device B: derived identity, the seed key; nothing there yet.
    const b = await ctxB.newPage();
    wirePageLogging(b);
    await bootWallet(b, { mnemonic, vssUrl: VSS_URL, unlock: false });
    expect((await wcall(b, 'getVssBackupInfo')).backupExists).toBe(false);
    await wcall(b, 'restoreFromVss');
    const restored = await wcall(b, 'listAssets');
    expect(restored.nia.map((x) => x.assetId)).toEqual([assetId]);
    const before = await wcall(b, 'getVssBackupInfo');
    expect(before.backupExists).toBe(false);
    expect(before.backupRequired).toBe(true);
    const version = await wcall(b, 'backupToVss');
    expect(version).toBeGreaterThan(0);
    const after = await wcall(b, 'getVssBackupInfo');
    expect(after.backupExists).toBe(true);
    expect(after.knownVersion).toBe(version);
    expect(after.backupRequired).toBe(false);
    report('phrase-key VSS backup', {
      restored: assetId,
      seedKeyVersion: version,
    });
    await wcall(b, 'destroy');
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
});

test('G: an older device does not move its state over a newer backup in the pre-beta.18 store', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext()));
  try {
    const [a, b, c] = await Promise.all(contexts.map((x) => x.newPage()));
    for (const p of [a, b, c]) wirePageLogging(p);
    const { mnemonic, masterFingerprint } = await generateKeys('regtest');
    const legacy = {
      serverUrl: VSS_URL,
      storeId: getBackupStoreId(masterFingerprint),
      signingKey: deriveVssSigningKeyFromMnemonic(mnemonic),
    };

    // A, before beta.18: its state in the old store.
    const { dataDir } = await bootWallet(a, { mnemonic, vss: legacy });
    await fundAndCreateUtxos(a, 3);
    const first = await wcall(a, 'issueAssetNia', {
      ticker: 'E2EO',
      name: 'E2E Old',
      precision: 0,
      amounts: [5],
    });
    await wcall(a, 'backupToVss');
    await wcall(a, 'destroy');

    // B restores it, issues another asset and backs up: a newer version.
    await bootWallet(b, { mnemonic, vss: legacy, unlock: false });
    await wcall(b, 'restoreFromVss');
    await wcall(b, 'unlock', {
      indexerUrl: STAND.indexerUrl,
      proxyEndpoint: STAND.proxyEndpoint,
    });
    const second = await wcall(b, 'issueAssetNia', {
      ticker: 'E2EN',
      name: 'E2E New',
      precision: 0,
      amounts: [6],
    });
    await wcall(b, 'backupToVss');
    await wcall(b, 'destroy');

    // A updates (derived identity, own store) and makes a change: held.
    const warnings = [];
    a.on('console', (m) => {
      if (m.type() === 'warning') warnings.push(m.text());
    });
    await bootWallet(a, { mnemonic, dataDir, vssUrl: VSS_URL });
    await wcall(a, 'refreshWallet');
    expect((await wcall(a, 'getVssBackupInfo')).backupExists).toBe(false);
    await wcall(a, 'destroy');
    expect(warnings.some((w) => w.includes('newer backup'))).toBe(true);

    // A new device restores B's state, both assets.
    await bootWallet(c, { mnemonic, vssUrl: VSS_URL, unlock: false });
    await wcall(c, 'restoreFromVss');
    const assets = (await wcall(c, 'listAssets')).nia.map((x) => x.assetId);
    expect(assets.sort()).toEqual([first.assetId, second.assetId].sort());
    await wcall(c, 'destroy');
  } finally {
    await Promise.all(contexts.map((x) => x.close()));
  }
});

test('G: a wallet whose pre-beta.18 backup is its own moves to its own store, also offline', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const contexts = await Promise.all([0, 1].map(() => browser.newContext()));
  try {
    const [a, c] = await Promise.all(contexts.map((x) => x.newPage()));
    for (const p of [a, c]) wirePageLogging(p);
    const { mnemonic, masterFingerprint } = await generateKeys('regtest');

    // Before beta.18: A backs up to the old store.
    const { dataDir } = await bootWallet(a, {
      mnemonic,
      vss: {
        serverUrl: VSS_URL,
        storeId: getBackupStoreId(masterFingerprint),
        signingKey: deriveVssSigningKeyFromMnemonic(mnemonic),
      },
    });
    await fundAndCreateUtxos(a, 3);
    const first = await wcall(a, 'issueAssetNia', {
      ticker: 'E2EM',
      name: 'E2E Move 1',
      precision: 0,
      amounts: [3],
    });
    await wcall(a, 'backupToVss');
    await wcall(a, 'destroy');

    // A updates and issues offline, without unlock(): the move check and
    // the upload to its own store run before destroy() resolves.
    await bootWallet(a, { mnemonic, dataDir, vssUrl: VSS_URL, unlock: false });
    expect((await wcall(a, 'getVssBackupInfo')).backupExists).toBe(false);
    const second = await wcall(a, 'issueAssetNia', {
      ticker: 'E2EN',
      name: 'E2E Move 2',
      precision: 0,
      amounts: [4],
    });
    await wcall(a, 'destroy');
    await bootWallet(a, { mnemonic, dataDir, vssUrl: VSS_URL, unlock: false });
    const info = await wcall(a, 'getVssBackupInfo');
    report('moved VSS store', info);
    expect(info.backupExists).toBe(true);
    await wcall(a, 'destroy');

    // A new device restores from the own store: both assets.
    await bootWallet(c, { mnemonic, vssUrl: VSS_URL, unlock: false });
    await wcall(c, 'restoreFromVss');
    const assets = (await wcall(c, 'listAssets')).nia.map((x) => x.assetId);
    expect(assets.sort()).toEqual([first.assetId, second.assetId].sort());
    await wcall(c, 'destroy');
  } finally {
    await Promise.all(contexts.map((x) => x.close()));
  }
});
