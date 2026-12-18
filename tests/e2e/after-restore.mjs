/**
 * Checks that a wallet works after a restore, not only that it shows the same
 * balances: `e-persistence` (byte backup) and `g-vss` share them.
 * `prepareRestoreCheck` runs before the backup, `checkAfterRestore` on the
 * restored and connected wallet.
 */
import { expect } from '@playwright/test';
import { HEX_32 } from '@utexo/rgb-sdk-core/conformance';
import {
  bootWallet,
  fundAndCreateUtxos,
  settle,
  wcall,
  wirePageLogging,
} from './client.mjs';
import { confirm, mine } from './stand.mjs';

/** Colorable UTXOs that a wallet needs for these checks. */
export const RESTORE_UTXOS = 8;

const IFA_ISSUED = 1000;
const BURNED = 120;
const INFLATIONS = [70, 30];
const SENT = 30;
/** The peer pays these back. Each amount is different, so a mix-up shows. */
const OLD_BLIND = 7;
const OLD_WITNESS = 5;
const NEW_BLIND = 3;
const NEW_WITNESS = 2;

/** Before the backup: an IFA asset and two invoices that nobody has paid yet. */
export async function prepareRestoreCheck(page, assetId) {
  const ifa = await wcall(page, 'issueAssetIfa', {
    ticker: 'E2EA',
    name: 'E2E After Restore',
    precision: 0,
    amounts: [IFA_ISSUED],
    inflationAmounts: [INFLATIONS.reduce((sum, n) => sum + n, 0)],
    rejectListUrl: null,
  });
  return {
    assetId,
    ifaAssetId: ifa.assetId,
    blind: await wcall(page, 'blindReceive', { assetId, amount: OLD_BLIND }),
    witness: await wcall(page, 'witnessReceive', {
      assetId,
      amount: OLD_WITNESS,
    }),
  };
}

const balance = async (page, assetId) =>
  (
    await wcall(page, 'getAssetBalance', assetId).catch((error) => {
      // A wallet that has not received the asset yet.
      if (error.code === 'ASSET_NOT_FOUND') return { settled: 0n };
      throw error;
    })
  ).settled;

/** The only transfer with this txid or recipient is settled, with `amount`. */
async function expectTransfer(page, assetId, by, kind, amount) {
  const found = (await wcall(page, 'listTransfers', assetId)).filter((t) =>
    by.txid ? t.txid === by.txid : t.recipientId === by.recipientId
  );
  expect(found).toHaveLength(1);
  expect(found[0]).toMatchObject({
    kind,
    status: 'Settled',
    amount: BigInt(amount),
  });
}

/**
 * Runs the wallet operations on `page` against a new peer, then reloads the
 * page, opens the same wallet (`config`) and compares its state.
 */
export async function checkAfterRestore(browser, page, config, before) {
  const { assetId, ifaAssetId } = before;
  const start = await balance(page, assetId);
  const context = await browser.newContext();
  try {
    const peer = await context.newPage();
    wirePageLogging(peer);
    await bootWallet(peer);
    await fundAndCreateUtxos(peer, RESTORE_UTXOS);

    const to = await wcall(peer, 'blindReceive', { amount: SENT });
    const sent = await wcall(page, 'onchainSend', {
      invoice: to.invoice,
      assetId,
      feeRate: 2,
    });
    expect(sent.txid).toMatch(HEX_32);
    await settle(
      [peer, page],
      async () =>
        (await balance(peer, assetId)) === BigInt(SENT) &&
        (await balance(page, assetId)) === start - BigInt(SENT)
    );
    await expectTransfer(page, assetId, { txid: sent.txid }, 'Send', SENT);
    await expectTransfer(peer, assetId, to, 'ReceiveBlind', SENT);

    let received = 0n;
    const payBack = async (invoice, kind, amount) => {
      const { txid } = await wcall(peer, 'onchainSend', {
        invoice: invoice.invoice,
        assetId,
        feeRate: 2,
        ...(kind === 'ReceiveWitness' && { witnessData: { amountSat: 1000 } }),
      });
      received += BigInt(amount);
      await settle(
        [page, peer],
        async () =>
          (await balance(page, assetId)) === start - BigInt(SENT) + received &&
          (await balance(peer, assetId)) === BigInt(SENT) - received
      );
      await expectTransfer(
        page,
        assetId,
        { recipientId: invoice.recipientId },
        kind,
        amount
      );
      await expectTransfer(peer, assetId, { txid }, 'Send', amount);
    };

    // Invoices from before the backup, and new ones. The new witness invoice is
    // made before the old one is paid: it must not get the same address.
    await payBack(before.blind, 'ReceiveBlind', OLD_BLIND);
    const witness = await wcall(page, 'witnessReceive', {
      assetId,
      amount: NEW_WITNESS,
    });
    expect(witness.recipientId).not.toBe(before.witness.recipientId);
    await payBack(before.witness, 'ReceiveWitness', OLD_WITNESS);
    await payBack(witness, 'ReceiveWitness', NEW_WITNESS);
    const blind = await wcall(page, 'blindReceive', {
      assetId,
      amount: NEW_BLIND,
    });
    await payBack(blind, 'ReceiveBlind', NEW_BLIND);

    const burn = await wcall(page, 'burn', {
      assetId: ifaAssetId,
      amount: String(BURNED),
      burnRecipient: 'cd'.repeat(32),
      feeRate: 2,
      minConfirmations: 1,
    });
    await settle(
      [page],
      async () =>
        (await balance(page, ifaAssetId)) === BigInt(IFA_ISSUED - BURNED)
    );
    await expectTransfer(page, ifaAssetId, { txid: burn.txid }, 'Burn', BURNED);
    expect(
      (await wcall(page, 'getConsignment', ifaAssetId, burn.txid)).length
    ).toBeGreaterThan(0);

    const inflation = await wcall(page, 'inflate', {
      assetId: ifaAssetId,
      inflationAmounts: INFLATIONS,
      feeRate: 2,
    });
    const inflations = async () =>
      (await wcall(page, 'listTransfers', ifaAssetId)).filter(
        (t) => t.txid === inflation.txid
      );
    await settle([page], async () =>
      (await inflations()).every((t) => t.status === 'Settled')
    );
    expect(
      (await inflations())
        .map((t) => [t.kind, t.amount])
        .sort((a, b) => Number(b[1] - a[1]))
    ).toEqual(INFLATIONS.map((n) => ['Inflation', BigInt(n)]));

    expect(
      await wcall(page, 'createUtxos', { num: 2, upTo: false, feeRate: 2 })
    ).toBe(2);
    await mine(1);
    const issued = await wcall(page, 'issueAssetNia', {
      ticker: 'E2EN',
      name: 'E2E Issued After',
      precision: 0,
      amounts: [42],
    });
    expect(await balance(page, issued.assetId)).toBe(42n);
    const btc = async () =>
      (await wcall(peer, 'getBtcBalance')).vanilla.settled;
    const btcBefore = await btc();
    const btcTxid = await wcall(page, 'sendBtc', {
      address: await wcall(peer, 'getAddress'),
      amount: 5000,
      feeRate: 2,
    });
    await confirm(btcTxid);
    expect(await btc()).toBe(btcBefore + 5000);

    const state = async () => {
      await wcall(page, 'refresh');
      // A full sync: in rgb-lib-wasm 1.0.0-beta.7 the fast one can miss the
      // confirmation of a witness payment, in any wallet, so its sats stay out
      // of `btc.colored.settled`. Opening the wallet makes a full scan.
      await wcall(page, 'syncWallet');
      return {
        assets: await wcall(page, 'listAssets'),
        btc: await wcall(page, 'getBtcBalance'),
        nia: await wcall(page, 'listTransfers', assetId),
        ifa: await wcall(page, 'listTransfers', ifaAssetId),
      };
    };
    const expected = await state();
    await wcall(page, 'destroy');
    await page.reload();
    await bootWallet(page, config);
    expect(await state()).toEqual(expected);
  } finally {
    await context.close();
  }
}
