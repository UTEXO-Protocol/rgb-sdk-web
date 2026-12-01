/**
 * Scenario I — amounts in the history of operations the public API does not
 * have: one send to two wallets, one send of units and an inflation right, and
 * a BFA mint. They run on the raw WASM wallet (harness/raw.mjs); the history is
 * read through the engine. The mint needs anvil and is skipped without it.
 */
import { test, expect } from '@playwright/test';
import { report } from '@utexo/rgb-sdk-core/conformance';
import {
  bootWallet,
  fundAndCreateUtxos,
  rawCall,
  settle,
  wcall,
  wirePageLogging,
} from './client.mjs';
import {
  EVM_CHAIN_ID,
  EVM_URL,
  deployBridge,
  evmBlock,
  evmUp,
  lockFunds,
} from './evm.mjs';
import { STAND } from './stand.mjs';

/** Wallets in their own browser profiles, funded; the first one is raw. */
async function wallets(browser, count, opts = {}) {
  const contexts = [];
  const pages = [];
  for (let i = 0; i < count; i++) {
    contexts.push(await browser.newContext());
    const page = await contexts[i].newPage();
    wirePageLogging(page);
    await bootWallet(page, { raw: i === 0, ...opts });
    await fundAndCreateUtxos(page, 6);
    pages.push(page);
  }
  return { pages, close: () => Promise.all(contexts.map((c) => c.close())) };
}

const { proxyEndpoint } = STAND;

/** The transfers of one transaction, or of one invoice. */
async function transfers(page, assetId, by) {
  const list = await wcall(page, 'listTransfers', assetId).catch(() => []);
  return list.filter((t) =>
    by.txid ? t.txid === by.txid : t.recipientId === by.recipientId
  );
}

/** Waits until every [page, by] has `count` (default 1) settled transfers. */
const settled = (pages, assetId, expected) =>
  settle(pages, async () => {
    for (const [page, by, count = 1] of expected) {
      const found = await transfers(page, assetId, by);
      if (found.length !== count || found.some((t) => t.status !== 'Settled'))
        return false;
    }
    return true;
  });

const shown = (t) => [t.kind, t.recipientId, t.amount, t.amountBaseUnits];

test('I: one send to two wallets shows each recipient its own amount', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { pages, close } = await wallets(browser, 3);
  const [sender, first, second] = pages;
  try {
    const { assetId } = await wcall(sender, 'issueAssetNia', {
      ticker: 'E2EM',
      name: 'E2E Many',
      precision: 0,
      amounts: [1000],
    });
    const a = await wcall(first, 'blindReceive', { amount: 100 });
    const b = await wcall(second, 'blindReceive', { amount: 250 });
    const { txid } = await rawCall(sender, 'send', {
      assetId,
      invoices: [a.invoice, b.invoice],
      proxyEndpoint,
    });
    await settled([first, second, sender], assetId, [
      [sender, { txid }, 2],
      [first, a],
      [second, b],
    ]);

    const sent = await transfers(sender, assetId, { txid });
    report('one send to two wallets', sent);
    expect(sent.map(shown).sort((x, y) => x[2] - y[2])).toEqual([
      ['Send', a.recipientId, 100, '100'],
      ['Send', b.recipientId, 250, '250'],
    ]);
    // Both rows share the change, which is not an amount sent to anyone.
    for (const row of sent)
      expect(row.assignments).toMatchObject([
        { type: 'Fungible', amount: 650 },
      ]);
    expect((await transfers(first, assetId, a)).map(shown)).toEqual([
      ['ReceiveBlind', a.recipientId, 100, '100'],
    ]);
    expect((await transfers(second, assetId, b)).map(shown)).toEqual([
      ['ReceiveBlind', b.recipientId, 250, '250'],
    ]);
    expect((await wcall(sender, 'getAssetBalance', assetId)).settled).toBe(650);
  } finally {
    await close();
  }
});

test('I: a send of units and an inflation right shows no amount for the right', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { pages, close } = await wallets(browser, 3);
  const [sender, first, second] = pages;
  try {
    const { assetId } = await wcall(sender, 'issueAssetIfa', {
      ticker: 'E2EX',
      name: 'E2E Mixed',
      precision: 0,
      amounts: [1005],
      inflationAmounts: [100],
      rejectListUrl: null,
    });
    // Only a wallet that knows the asset can ask for its inflation right.
    const known = await wcall(second, 'blindReceive', { amount: 5 });
    await wcall(sender, 'onchainSend', {
      invoice: known.invoice,
      assetId,
      feeRate: 2,
    });
    await settled([second, sender], assetId, [
      [second, known],
      [sender, known],
    ]);
    const units = await wcall(first, 'blindReceive', { amount: 66 });
    const right = await wcall(second, 'blindReceive', {
      assetId,
      assignmentKind: 'InflationRight',
      amount: 30,
    });
    const { txid } = await rawCall(sender, 'send', {
      assetId,
      invoices: [units.invoice, right.invoice],
      proxyEndpoint,
    });
    await settled([first, second, sender], assetId, [
      [sender, { txid }, 2],
      [first, units],
      [second, right],
    ]);

    const sent = await transfers(sender, assetId, { txid });
    report('a send of units and a right', sent);
    const row = (to) => sent.find((t) => t.recipientId === to.recipientId);
    expect(shown(row(units))).toEqual(['Send', units.recipientId, 66, '66']);
    expect(row(right).kind).toBe('Send');
    expect(row(right)).not.toHaveProperty('amount');
    expect(row(right)).not.toHaveProperty('amountBaseUnits');
    expect(row(right).requestedAssignment).toMatchObject({
      type: 'InflationRight',
      amount: 30,
    });
    // The change is in the row of the right too.
    expect(row(right).assignments).toContainEqual(
      expect.objectContaining({ type: 'Fungible', amount: 934 })
    );

    expect((await transfers(first, assetId, units)).map(shown)).toEqual([
      ['ReceiveBlind', units.recipientId, 66, '66'],
    ]);
    const [got] = await transfers(second, assetId, right);
    expect(got.kind).toBe('ReceiveBlind');
    expect(got).not.toHaveProperty('amount');
    expect(got).not.toHaveProperty('amountBaseUnits');
    expect(got.assignments).toMatchObject([
      { type: 'InflationRight', amount: 30 },
    ]);
  } finally {
    await close();
  }
});

test('I: a BFA mint shows the minted amount to both wallets', async ({
  browser,
}) => {
  test.skip(!(await evmUp()), `no anvil (chain ${EVM_CHAIN_ID}) at ${EVM_URL}`);
  test.setTimeout(600_000);
  const { pages, close } = await wallets(browser, 2, {
    evmRpcUrls: { [EVM_CHAIN_ID]: EVM_URL },
    evmMintLockBlocks: { [EVM_CHAIN_ID]: { min: 2, max: 1_000_000 } },
  });
  const [issuer, receiver] = pages;
  try {
    const bridge = await deployBridge();
    const assetId = await rawCall(issuer, 'issueAssetBfa', {
      bridge,
      chainId: EVM_CHAIN_ID,
      // The last mint right cannot be spent.
      mintRights: 3,
    });
    const to = await wcall(receiver, 'blindReceive', { amount: 100 });
    const beforeBlock = (await evmBlock()) + 1000;
    const { psbt, opid } = await rawCall(issuer, 'mintBegin', {
      assetId,
      invoice: to.invoice,
      beforeBlock,
      proxyEndpoint,
    });

    // The receiver checks the mint and learns which lock it needs.
    await wcall(receiver, 'refresh');
    const mint = await wcall(receiver, 'getReceivedMint', to.recipientId);
    report('getReceivedMint before the lock', mint);
    expect(mint).toMatchObject({
      opid,
      amount: '100',
      beforeBlock: String(beforeBlock),
      evmChainId: EVM_CHAIN_ID,
    });
    expect(mint.bridgeContract.toLowerCase()).toBe(bridge);
    await lockFunds(bridge, mint.lockId, 100);

    const { txid } = await rawCall(issuer, 'mintEnd', { psbt });
    await settled([receiver, issuer], assetId, [
      [issuer, { txid }],
      [receiver, to],
    ]);

    const [minted] = await transfers(issuer, assetId, { txid });
    report('the mint of the issuer', minted);
    expect(shown(minted)).toEqual(['Mint', to.recipientId, 100, '100']);
    expect(minted.assignments).toEqual([]);
    expect((await transfers(receiver, assetId, to)).map(shown)).toEqual([
      ['ReceiveBlind', to.recipientId, 100, '100'],
    ]);
    expect((await wcall(receiver, 'getAssetBalance', assetId)).settled).toBe(
      100
    );
  } finally {
    await close();
  }
});
