/**
 * Scenario J — rgb-lib-wasm beta.8 alignment on the real runtime: address
 * reuse (vanilla and colored), the refusal of an invoice with no transport
 * endpoint and the out-of-band flow, UDA and CFA (issue, list, send), and the
 * engine-only methods: contracts, inspectPsbt, descriptors, drain, delete,
 * link, checkProxyUrl and fillSpvProofs.
 */
import { test, expect } from '@playwright/test';
import { report, HEX_32 } from '@utexo/rgb-sdk-core/conformance';
import {
  bootWallet,
  fundAndCreateUtxos,
  openHarness,
  scall,
  scallError,
  settle,
  wcall,
  wcallError,
  wirePageLogging,
} from './client.mjs';
import { STAND, fund, mine } from './stand.mjs';

/** The addresses of a transaction's outputs, from esplora. */
async function outputAddresses(txid) {
  const r = await fetch(`${STAND.indexerUrl}/tx/${txid}`);
  if (!r.ok) throw new Error(`esplora tx ${txid}: HTTP ${r.status}`);
  return (await r.json()).vout.map((o) => o.scriptpubkey_address ?? null);
}

async function pages(browser, n) {
  const contexts = await Promise.all(
    Array.from({ length: n }, () => browser.newContext())
  );
  const list = await Promise.all(contexts.map((c) => c.newPage()));
  list.forEach(wirePageLogging);
  return {
    list,
    close: () => Promise.all(contexts.map((c) => c.close())),
  };
}

const balanceOf = async (page, assetId) =>
  (await wcall(page, 'getAssetBalance', assetId)).settled;

test('J: reuseAddresses keeps one vanilla address, change included, and a restore keeps it', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { list, close } = await pages(browser, 3);
  const [reusing, rotating, restored] = list;
  try {
    const boot = await bootWallet(reusing, { reuseAddresses: true });
    const first = await wcall(reusing, 'getAddress');
    expect(await wcall(reusing, 'getAddress')).toBe(first);

    await bootWallet(rotating); // the default: reuseAddresses false
    const a = await wcall(rotating, 'getAddress');
    expect(await wcall(rotating, 'getAddress')).not.toBe(a);

    // The change of a BTC send goes back to the first address.
    await fund(first);
    const to = await wcall(rotating, 'getAddress');
    const txid = await wcall(reusing, 'sendBtc', {
      address: to,
      amount: 10_000,
      feeRate: 2,
    });
    await mine(1);
    const outputs = await outputAddresses(txid);
    report('sendBtc outputs (reuseAddresses: true)', outputs);
    expect(outputs).toContain(to);
    expect(outputs).toContain(first);
    expect(outputs.filter((o) => o !== to)).toEqual([first]);

    // A byte backup restores with the same setting, and only with it.
    const backup = await wcall(reusing, 'exportBackup', { password: 'e2e-pw' });
    await wcall(reusing, 'destroy');
    await openHarness(restored);
    const config = {
      network: 'regtest',
      mnemonic: boot.mnemonic,
      dataDir: boot.dataDir,
      vssUrl: null,
      reuseAddresses: true,
    };
    const mismatch = await scallError(
      restored,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw' },
      { ...config, reuseAddresses: false }
    );
    // A given value is strict: core WALLET_SETTING_MISMATCH.
    expect(mismatch.code).toBe('WALLET_SETTING_MISMATCH');
    expect(mismatch.detail).toMatchObject({
      setting: 'reuseAddresses',
      expected: 'true',
      provided: 'false',
    });
    await scall(
      restored,
      'restoreBackup',
      { bytes: backup, password: 'e2e-pw' },
      config
    );
    // Left out, the wallet opens with its stored value (core U1).
    const { reuseAddresses: _stored, ...leftOut } = config;
    await bootWallet(restored, { ...leftOut, unlock: false });
    expect(await wcall(restored, 'getAddress')).toBe(first);
  } finally {
    await close();
  }
});

test('J: reuseColoredAddresses puts the createUtxos outputs on one address', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { list, close } = await pages(browser, 2);
  const [reusing, rotating] = list;
  try {
    const coloredOutputs = async (page) => {
      await fundAndCreateUtxos(page, 3);
      const txs = await wcall(page, 'listTransactions');
      const created = txs.find((t) => t.transactionType === 'CreateUtxos');
      expect(created, JSON.stringify(txs)).toBeTruthy();
      // The colored outputs are the colorable unspents of that transaction
      // (the change goes to a vanilla address, a new one unless
      // reuseAddresses is set, so getAddress() cannot tell it apart).
      const vouts = (await wcall(page, 'listUnspents'))
        .filter(
          (u) => u.utxo.colorable && u.utxo.outpoint.txid === created.txid
        )
        .map((u) => u.utxo.outpoint.vout);
      const addresses = await outputAddresses(created.txid);
      return vouts.map((vout) => addresses[vout]);
    };
    await bootWallet(reusing, { reuseColoredAddresses: true });
    const reused = await coloredOutputs(reusing);
    report('createUtxos colored outputs (reuseColoredAddresses)', reused);
    expect(reused).toHaveLength(3);
    expect(new Set(reused).size).toBe(1);

    await bootWallet(rotating);
    const rotated = await coloredOutputs(rotating);
    expect(new Set(rotated).size).toBe(3);
  } finally {
    await close();
  }
});

test('J: an invoice with no endpoint needs outOfBand, and the out-of-band flow settles', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { list, close } = await pages(browser, 2);
  const [sender, receiver] = list;
  try {
    await bootWallet(sender);
    await bootWallet(receiver);
    await fundAndCreateUtxos(sender, 5);
    await fundAndCreateUtxos(receiver, 5);
    const { assetId } = await wcall(sender, 'issueAssetNia', {
      ticker: 'E2EO',
      name: 'E2E Out Of Band',
      precision: 0,
      amounts: [100],
    });

    const inv = await wcall(receiver, 'blindReceive', {
      assetId: null,
      minConfirmations: 1,
      durationSeconds: 3600,
      outOfBand: true,
    });
    // A blind receive has the invoice's public key and no address.
    expect(inv.publicKey).toMatch(/^[0-9a-f]+$/);
    expect(inv).not.toHaveProperty('address');
    const decoded = await wcall(sender, 'decodeRGBInvoice', {
      invoice: inv.invoice,
    });
    expect(decoded.transportEndpoints).toEqual([]);

    const refused = await wcallError(sender, 'onchainSend', {
      invoice: inv.invoice,
      assetId,
      amount: 7,
      feeRate: 2,
    });
    expect(refused.code).toBe('UNSUPPORTED_CAPABILITY');
    expect(refused.message).toContain('outOfBand: true');
    const refusedBegin = await wcallError(sender, 'beginEnd.onchainSendBegin', {
      invoice: inv.invoice,
      assetId,
      amount: 7,
      feeRate: 2,
    });
    expect(refusedBegin.code).toBe('UNSUPPORTED_CAPABILITY');
    expect(await wcall(sender, 'listTransfers', assetId)).toHaveLength(1);

    const sent = await wcall(sender, 'onchainSend', {
      invoice: inv.invoice,
      assetId,
      amount: 7,
      feeRate: 2,
      outOfBand: true,
    });
    report('out-of-band send', sent);
    expect(typeof sent.entropy).toBe('bigint');
    const consignment = await wcall(
      sender,
      'getConsignment',
      assetId,
      sent.txid
    );
    const accepted = await wcall(
      receiver,
      'provideOutOfBandConsignment',
      consignment
    );
    report('provideOutOfBandConsignment', accepted);
    const acked = await wcall(sender, 'provideOutOfBandAck', inv.recipientId);
    report('provideOutOfBandAck', acked);
    expect(acked?.txid).toBe(sent.txid);

    await settle([receiver, sender], async () => {
      const [got, left] = await Promise.all([
        balanceOf(receiver, assetId).catch(() => 0n),
        balanceOf(sender, assetId),
      ]);
      return got === 7n && left === 93n;
    });
  } finally {
    await close();
  }
});

test('J: UDA and CFA issue, list and send; a contract imports into another wallet', async ({
  browser,
}) => {
  test.setTimeout(900_000);
  const { list, close } = await pages(browser, 3);
  const [sender, receiver, importer] = list;
  try {
    await bootWallet(sender);
    await bootWallet(receiver);
    await bootWallet(importer);
    await fundAndCreateUtxos(sender, 8);
    await fundAndCreateUtxos(receiver, 8);
    await fundAndCreateUtxos(importer, 3);

    const png = { $bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] };
    const cfa = await wcall(sender, 'issueAssetCfaFromBytes', {
      name: 'E2E Collectible',
      details: 'e2e',
      precision: 0,
      amounts: [50],
      media: png,
    });
    report('issueAssetCfaFromBytes', cfa);
    expect(cfa.issuedSupply).toBe(50n);
    expect(cfa.media?.mime).toBeTruthy();
    expect(cfa.media?.digest).toMatch(HEX_32);
    // A CFA has no ticker: the metadata says so with null.
    const cfaMetadata = await wcall(sender, 'getAssetMetadata', cfa.assetId);
    expect(cfaMetadata.ticker).toBeNull();
    const uda = await wcall(sender, 'issueAssetUdaFromBytes', {
      ticker: 'E2EU',
      name: 'E2E Unique',
      precision: 0,
      media: png,
      attachments: [{ $bytes: [1, 2, 3] }],
    });
    report('issueAssetUdaFromBytes', uda);
    expect(uda.token?.index).toBe(0);
    expect(uda.token?.attachments).toHaveLength(1);

    const assets = await wcall(sender, 'listAssets');
    expect(assets.cfa.map((x) => x.assetId)).toContain(cfa.assetId);
    expect(assets.uda.map((x) => x.assetId)).toContain(uda.assetId);
    const onlyCfa = await wcall(sender, 'listAssets', {
      filterAssetSchemas: ['Cfa'],
    });
    expect(onlyCfa.nia).toEqual([]);
    expect(onlyCfa.cfa).toHaveLength(1);

    // CFA: a blank invoice and an amount.
    const cfaInvoice = await wcall(receiver, 'blindReceive', {
      assetId: null,
      minConfirmations: 1,
      durationSeconds: 3600,
    });
    await wcall(sender, 'onchainSend', {
      invoice: cfaInvoice.invoice,
      assetId: cfa.assetId,
      amount: 20,
      feeRate: 2,
    });
    // UDA: rgb-lib makes a blank invoice `Any` (a kind needs the asset);
    // the sender moves the token, with no amount.
    const udaInvoice = await wcall(receiver, 'blindReceive', {
      assetId: null,
      minConfirmations: 1,
      durationSeconds: 3600,
    });
    await wcall(sender, 'onchainSend', {
      invoice: udaInvoice.invoice,
      assetId: uda.assetId,
      feeRate: 2,
    });
    await settle([receiver, sender], async () => {
      const got = await wcall(receiver, 'listAssets');
      const cfaGot = got.cfa.find((x) => x.assetId === cfa.assetId);
      const udaGot = got.uda.find((x) => x.assetId === uda.assetId);
      return cfaGot?.balance.settled === 20n && udaGot?.balance.settled === 1n;
    });
    report('receiver assets', await wcall(receiver, 'listAssets'));

    // A contract exported by the issuer makes the asset known elsewhere.
    const exported = await wcall(sender, 'exportContract', cfa.assetId);
    expect(exported.contract.$bytes.length).toBeGreaterThan(0);
    expect(exported.media).toHaveLength(1);
    const unknown = await wcallError(importer, 'blindReceive', {
      assetId: cfa.assetId,
      amount: 1,
      minConfirmations: 1,
      durationSeconds: 3600,
    });
    report('receive of an unknown asset', unknown.code);
    await wcall(importer, 'importContract', exported.contract, {
      media: exported.media,
    });
    const known = await wcall(importer, 'listAssets');
    expect(known.cfa.map((x) => x.assetId)).toContain(cfa.assetId);
    await wcall(importer, 'blindReceive', {
      assetId: cfa.assetId,
      amount: 1,
      minConfirmations: 1,
      durationSeconds: 3600,
    });
  } finally {
    await close();
  }
});

test('J: inspectPsbt, descriptors, receive address, deleteTransfers, link and drainTo', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { list, close } = await pages(browser, 2);
  const [page, other] = list;
  try {
    await bootWallet(page);
    await bootWallet(other);
    await fundAndCreateUtxos(page, 3);

    // inspectPsbt on a begun BTC send, then cancel it.
    const to = await wcall(other, 'getAddress');
    const psbt = await wcall(page, 'beginEnd.sendBtcBegin', {
      address: to,
      amount: 5_000,
      feeRate: 2,
    });
    const inspected = await wcall(page, 'inspectPsbt', psbt);
    report('inspectPsbt', inspected);
    const pending = await wcall(page, 'beginEnd.listPendingVanillaTxs');
    expect(pending.map((p) => p.txid)).toContain(inspected.txid);
    expect(inspected.feeSat).toBe(
      inspected.totalInputSat - inspected.totalOutputSat
    );
    expect(inspected.inputs.every((i) => i.isMine)).toBe(true);
    expect(inspected.outputs.find((o) => o.address === to)?.isMine).toBe(false);
    await wcall(page, 'beginEnd.abortPendingVanillaTx', inspected.txid);

    // Descriptors hold the private keys here: checked, never printed.
    const descriptors = await wcall(page, 'getDescriptors');
    expect(Object.keys(descriptors).sort()).toEqual(['colored', 'vanilla']);
    expect(descriptors.colored).toMatch(/^tr\(/);
    expect(descriptors.vanilla).toMatch(/^tr\(/);

    // A witness receive can reuse the colored address of an earlier one;
    // another address (here a vanilla one) is refused by rgb-lib.
    const receive = {
      assetId: null,
      amount: 1,
      minConfirmations: 1,
      durationSeconds: 3600,
    };
    const earlier = await wcall(other, 'witnessReceive', receive);
    // A witness receive has its public key and the address it receives on.
    expect(earlier.publicKey).toMatch(/^[0-9a-f]+$/);
    expect(earlier.address).toMatch(/^bcrt1/);
    const again = await wcall(other, 'witnessReceive', {
      ...receive,
      address: earlier.address,
    });
    expect(again.address).toBe(earlier.address);
    const vanilla = await wcallError(other, 'witnessReceive', {
      ...receive,
      address: await wcall(other, 'getAddress'),
    });
    expect(vanilla.message).toContain('colored keychain');

    // A failed transfer can be deleted.
    const blind = await wcall(page, 'blindReceive', {
      assetId: null,
      minConfirmations: 1,
      durationSeconds: 3600,
    });
    await wcall(page, 'failTransfers', {
      batchTransferIdx: blind.batchTransferIdx,
    });
    expect(
      await wcall(page, 'deleteTransfers', {
        batchTransferIdx: blind.batchTransferIdx,
      })
    ).toBe(true);
    const left = await wcall(page, 'listTransfers');
    expect(
      left.some((t) => t.batchTransferIdx === blind.batchTransferIdx)
    ).toBe(false);

    // link reaches rgb-lib: an NIA has no link right.
    const { assetId } = await wcall(page, 'issueAssetNia', {
      ticker: 'E2EL',
      name: 'E2E Link',
      precision: 0,
      amounts: [10],
    });
    const linked = await wcallError(page, 'link', {
      assetId,
      linkedToContract: assetId,
      feeRate: 2,
    });
    report('link of an NIA', { code: linked.code, message: linked.message });
    expect(linked.operation).toBe('link');

    // An IFA issued with linkRight holds a LinkRight allocation.
    const linkable = await wcall(page, 'issueAssetIfa', {
      ticker: 'E2EK',
      name: 'E2E Linkable',
      precision: 0,
      amounts: [10],
      inflationAmounts: [],
      linkRight: true,
    });
    const allocations = (await wcall(page, 'listUnspents')).flatMap((u) =>
      u.rgbAllocations.filter((a) => a.assetId === linkable.assetId)
    );
    report('allocations of a linkable IFA', allocations);
    expect(allocations.map((a) => a.assignment.type)).toContain('LinkRight');

    // drainTo (core) needs destroyAssets, then empties the wallet.
    const refused = await wcallError(page, 'drainTo', { address: to });
    expect(refused.code).toBe('INVALID_PARAMS');
    const drainedTxid = await wcall(page, 'drainTo', {
      address: to,
      feeRate: 2,
      destroyAssets: true,
    });
    await mine(1);
    expect(await outputAddresses(drainedTxid)).toEqual([to]);
    const btc = await wcall(page, 'getBtcBalance');
    expect(btc.vanilla.settled + btc.colored.settled).toBe(0);
  } finally {
    await close();
  }
});

test('J: checkProxyUrl and fillSpvProofs need no wallet', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { list, close } = await pages(browser, 2);
  const [sender, receiver] = list;
  try {
    await openHarness(sender);
    await scall(sender, 'checkProxyUrl', STAND.proxyEndpoint);
    const notProxy = await scallError(
      sender,
      'checkProxyUrl',
      STAND.indexerUrl
    );
    report('checkProxyUrl of esplora', {
      code: notProxy.code,
      message: notProxy.message,
    });
    expect(notProxy.operation).toBe('checkProxyUrl');

    await bootWallet(sender);
    await bootWallet(receiver);
    await fundAndCreateUtxos(sender, 3);
    await fundAndCreateUtxos(receiver, 3);
    const { assetId } = await wcall(sender, 'issueAssetNia', {
      ticker: 'E2EP',
      name: 'E2E Proofs',
      precision: 0,
      amounts: [10],
    });
    const inv = await wcall(receiver, 'blindReceive', {
      assetId: null,
      minConfirmations: 1,
      durationSeconds: 3600,
    });
    const sent = await wcall(sender, 'onchainSend', {
      invoice: inv.invoice,
      assetId,
      amount: 3,
      feeRate: 2,
    });
    await settle(
      [receiver, sender],
      async () => (await balanceOf(sender, assetId)) === 7n
    );
    const consignment = await wcall(
      sender,
      'getConsignment',
      assetId,
      sent.txid
    );
    const fill = await scall(sender, 'fillSpvProofs', consignment, {
      network: 'regtest',
      indexerUrl: STAND.indexerUrl,
    });
    report('fillSpvProofs', {
      withoutProof: fill.withoutProof,
      rewritten: 'consignment' in fill,
    });
    expect(fill.withoutProof).toEqual([]);
  } finally {
    await close();
  }
});
