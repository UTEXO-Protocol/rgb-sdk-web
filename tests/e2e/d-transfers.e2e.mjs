/**
 * Scenario D — asset transfers between two wallets in two browser contexts:
 * onchainSend to blinded, witness and donation invoices, each settled on both
 * sides; then the input checks, and sends of another amount than the invoice
 * asks for, under each receive amount policy. Ported from rgb-sdk-web
 * (tests/e2e/c-assets.spec.ts, onchainSend tests) with a wasm counterparty
 * instead of the native Faucet node.
 */
import { test, expect } from '@playwright/test';
import {
  report,
  expectFields,
  expectEach,
  expectNoWireKeys,
  HEX_32,
} from '@utexo/rgb-sdk-core/conformance';
import {
  bootWallet,
  fundAndCreateUtxos,
  settle,
  wcall,
  wcallError,
  wirePageLogging,
} from './client.mjs';
import { STAND } from './stand.mjs';
import { TRANSFER_FIELDS } from './vocab.mjs';

const SEND_AMOUNT = 5;

async function twoWallets(browser) {
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [sender, receiver] = await Promise.all(
    contexts.map((c) => c.newPage())
  );
  wirePageLogging(sender);
  wirePageLogging(receiver);
  await bootWallet(sender);
  await bootWallet(receiver);
  return {
    sender,
    receiver,
    close: () => Promise.all(contexts.map((c) => c.close())),
  };
}

test('D: onchainSend pays blinded, witness and donation invoices', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const { sender, receiver, close } = await twoWallets(browser);
  try {
    await fundAndCreateUtxos(sender, 8);
    await fundAndCreateUtxos(receiver, 8);
    const { assetId } = await wcall(sender, 'issueAssetNia', {
      ticker: 'E2ES',
      name: 'E2E Send Asset',
      precision: 0,
      amounts: [1000],
    });

    const variations = [
      { label: 'blinded', witness: false, donation: false },
      { label: 'witness', witness: true, donation: false },
      { label: 'donation', witness: false, donation: true },
    ];
    let paid = 0n;
    for (const v of variations) {
      // The receiver does not know the asset yet, so the invoice is blank and
      // the sender names the asset (rgb-lib refuses an unknown assetId).
      const inv = await wcall(receiver, 'onchainReceive', {
        minConfirmations: 1,
        durationSeconds: 3600,
        witness: v.witness,
      });
      report(`receiver: onchainReceive — ${v.label}`, inv);

      const sent = await wcall(sender, 'onchainSend', {
        invoice: inv.invoice,
        assetId,
        amount: SEND_AMOUNT,
        feeRate: 2,
        donation: v.donation,
        ...(v.witness ? { witnessData: { amountSat: 1000 } } : {}),
      });
      report(`sender: onchainSend — ${v.label}`, sent);
      expectFields(sent, {
        txid: { type: 'string', pattern: HEX_32 },
        batchTransferIdx: { type: 'number' },
        entropy: { type: 'bigint' },
      });
      expectNoWireKeys(sent);
      paid += BigInt(SEND_AMOUNT);

      await settle([receiver, sender], async () => {
        const ts = await wcall(sender, 'listTransfers', assetId);
        const out = ts.find((t) => t.txid === sent.txid);
        const rs = await wcall(receiver, 'listTransfers', assetId).catch(
          () => []
        );
        const recv = rs.find((t) => t.recipientId === inv.recipientId);
        return out?.status === 'Settled' && recv?.status === 'Settled';
      });

      const recvBalance = await wcall(receiver, 'getAssetBalance', assetId);
      report(`receiver: balance after ${v.label}`, recvBalance);
      expect(recvBalance.settled).toBe(paid);
      expect((await wcall(sender, 'getAssetBalance', assetId)).settled).toBe(
        1000n - paid
      );
    }

    const senderTransfers = await wcall(sender, 'listTransfers', assetId);
    expectEach(senderTransfers, TRANSFER_FIELDS);
    // Each send reports what it sent, not its change.
    expect(
      senderTransfers.filter((t) => t.kind === 'Send').map((t) => t.amount)
    ).toEqual(variations.map(() => BigInt(SEND_AMOUNT)));
    const receiverTransfers = await wcall(receiver, 'listTransfers', assetId);
    report('receiver: listTransfers', receiverTransfers);
    expectEach(receiverTransfers, TRANSFER_FIELDS);
    expect(receiverTransfers.map((t) => t.amount)).toEqual(
      variations.map(() => BigInt(SEND_AMOUNT))
    );
    expect(
      receiverTransfers.filter((t) => t.kind === 'ReceiveBlind').length
    ).toBe(2);
    expect(
      receiverTransfers.filter((t) => t.kind === 'ReceiveWitness').length
    ).toBe(1);

    // Now the receiver knows the asset and can name it in an invoice.
    const named = await wcall(receiver, 'witnessReceive', {
      assetId,
      amount: 7,
    });
    const decoded = await wcall(sender, 'decodeRGBInvoice', {
      invoice: named.invoice,
    });
    expect(decoded.assetId).toBe(assetId);
    expect(decoded.assignment).toMatchObject({ type: 'Fungible', amount: 7n });
  } finally {
    await close();
  }
});

test('D: onchainSend rejects a blank invoice with no assetId and a witness invoice with no witnessData', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const { sender, receiver, close } = await twoWallets(browser);
  try {
    await fundAndCreateUtxos(receiver, 4);
    await fundAndCreateUtxos(sender, 4);
    const { assetId } = await wcall(sender, 'issueAssetNia', {
      ticker: 'E2ER',
      name: 'E2E Reject',
      precision: 0,
      amounts: [100],
    });

    const blinded = await wcall(receiver, 'onchainReceive', {
      durationSeconds: 3600,
      witness: false,
    });
    expect(blinded.recipientId).toContain('utxob:');
    const noAsset = await wcallError(sender, 'onchainSend', {
      invoice: blinded.invoice,
      amount: SEND_AMOUNT,
      feeRate: 2,
    });
    report('blank invoice, no assetId', noAsset.detail);
    expect(noAsset.code).toBe('INVALID_PARAMS');
    expect(noAsset.detail.message).toMatch(/asset/i);

    const witness = await wcall(receiver, 'onchainReceive', {
      durationSeconds: 3600,
      witness: true,
    });
    expect(witness.recipientId).toContain('wvout:');
    const noWitnessData = await wcallError(sender, 'onchainSend', {
      invoice: witness.invoice,
      assetId,
      amount: SEND_AMOUNT,
      feeRate: 2,
    });
    report('witness invoice, no witnessData', noWitnessData.detail);
    expect(noWitnessData.operation).toBe('onchainSend');

    // Nothing was sent: the whole supply is still with the issuer.
    expect((await wcall(sender, 'getAssetBalance', assetId)).settled).toBe(
      100n
    );
  } finally {
    await close();
  }
});

/** Two funded wallets and an NIA of 1000 units issued by the sender. */
async function amountWallets(browser, ticker) {
  const { sender, receiver, close } = await twoWallets(browser);
  await fundAndCreateUtxos(sender, 8);
  await fundAndCreateUtxos(receiver, 8);
  const { assetId } = await wcall(sender, 'issueAssetNia', {
    ticker,
    name: 'E2E Amounts',
    precision: 0,
    amounts: [1000],
  });

  /** An invoice for `amount`; checks that it really asks for it. */
  const invoiceFor = async (amount, { witness = false, policy } = {}) => {
    const inv = await wcall(
      receiver,
      witness ? 'witnessReceive' : 'blindReceive',
      {
        assetId: null,
        amount,
        minConfirmations: 1,
        durationSeconds: 3600,
        ...(policy ? { receiveAmountPolicy: policy } : {}),
      }
    );
    const { assignment } = await wcall(sender, 'decodeRGBInvoice', {
      invoice: inv.invoice,
    });
    expect(assignment).toMatchObject({
      type: 'Fungible',
      amount: BigInt(amount),
    });
    return inv;
  };

  /** Both sides' rows of a send: { out, got } (undefined when absent). */
  const rows = async (inv, sent) => {
    const received = await wcall(receiver, 'listTransfers', assetId).catch(
      () => []
    );
    return {
      out: (await wcall(sender, 'listTransfers', assetId)).find(
        (t) => t.batchTransferIdx === sent.batchTransferIdx
      ),
      got: received.find((t) => t.recipientId === inv.recipientId),
    };
  };

  /** Settles the send and checks that exactly `amount` moved. */
  let paid = 0n;
  const arrives = async (label, inv, sent, amount) => {
    const { out, got } = await settle([receiver, sender], async () => {
      const both = await rows(inv, sent);
      if (both.out?.status === 'Failed') throw new Error(`${label}: Failed`);
      return (
        both.out?.status === 'Settled' && both.got?.status === 'Settled' && both
      );
    });
    paid += BigInt(amount);
    report(label, { sent: out.amount, received: got.amount, paid });
    expect(out.amount).toBe(BigInt(amount));
    expect(got.amount).toBe(BigInt(amount));
    expect((await wcall(receiver, 'getAssetBalance', assetId)).settled).toBe(
      paid
    );
    expect((await wcall(sender, 'getAssetBalance', assetId)).settled).toBe(
      1000n - paid
    );
  };

  /** The receiver refuses the send: it fails, moves nothing, is not resent. */
  const refused = async (label, inv, sent) => {
    const failed = await settle([receiver, sender], async () => {
      const both = await rows(inv, sent);
      return both.out?.status === 'Failed' && both;
    });
    const before = await wcall(sender, 'listTransfers', assetId);
    // More blocks and refreshes neither revive nor repeat it.
    let rounds = 0;
    await settle([receiver, sender], async () => ++rounds === 2);
    const after = await rows(inv, sent);
    report(label, { failed: failed.out, after: after.out });
    expect(after.out.status).toBe('Failed');
    // The receiver's row names no asset: the refused transfer never set it.
    const row = (await wcall(receiver, 'listTransfers')).find(
      (t) => t.recipientId === inv.recipientId
    );
    report(`${label}: the receiver's row`, row);
    expect(row.status).toBe('Failed');
    expect(
      (await wcall(sender, 'listTransfers', assetId)).map((t) => t.idx)
    ).toEqual(before.map((t) => t.idx));
    const tx = await fetch(`${STAND.indexerUrl}/tx/${sent.txid}`);
    expect(tx.status).toBe(404);
    const left = await wcall(sender, 'getAssetBalance', assetId);
    expect(left.settled).toBe(1000n - paid);
    expect(left.spendable).toBe(1000n - paid);
    const kept = await wcall(receiver, 'getAssetBalance', assetId);
    expect(kept.settled).toBe(paid);
    expect(kept.future).toBe(paid);
  };

  const send = (inv, amount, extra = {}) =>
    wcall(sender, 'onchainSend', {
      invoice: inv.invoice,
      assetId,
      ...(amount === undefined ? {} : { amount }),
      feeRate: 2,
      ...extra,
    });

  return { sender, assetId, invoiceFor, arrives, refused, send, close };
}

const WITNESS = { witnessData: { amountSat: 1000 } };

test('D: the amount given is sent, whatever the invoice asks for', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const w = await amountWallets(browser, 'E2EW');
  try {
    for (const [label, amount, witness] of [
      ['blinded, less', 4, false],
      ['blinded, more', 15, false],
      ['witness, less', 3, true],
      ['witness, more', 12, true],
      ['blinded, amount omitted', undefined, false],
      ['witness, amount omitted', undefined, true],
    ]) {
      const inv = await w.invoiceFor(10, { witness });
      const sent = await w.send(inv, amount, witness ? WITNESS : {});
      await w.arrives(`Whatever: ${label}`, inv, sent, amount ?? 10);
    }
  } finally {
    await w.close();
  }
});

test('D: an Exact or AtLeast invoice refuses the amounts its policy excludes', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const w = await amountWallets(browser, 'E2EP');
  try {
    // The receiver knows the asset first, so its balance can be read.
    const first = await w.invoiceFor(10, { policy: 'Exact' });
    await w.arrives('Exact: the amount asked', first, await w.send(first), 10);

    for (const amount of [9, 11]) {
      const exact = await w.invoiceFor(10, { policy: 'Exact' });
      const sent = await w.send(exact, amount);
      await w.refused(`Exact 10: ${amount} sent`, exact, sent);
    }

    const short = await w.invoiceFor(10, { policy: 'AtLeast' });
    await w.refused('AtLeast 10: 9 sent', short, await w.send(short, 9));

    const more = await w.invoiceFor(10, { policy: 'AtLeast' });
    await w.arrives('AtLeast 10: 11 sent', more, await w.send(more, 11), 11);
  } finally {
    await w.close();
  }
});

test('D: a batch and a send in steps also take another amount', async ({
  browser,
}) => {
  test.setTimeout(600_000);
  const w = await amountWallets(browser, 'E2EA');
  try {
    const one = await w.invoiceFor(10);
    const batch = await wcall(w.sender, 'onchainSendBatch', {
      recipients: [{ invoice: one.invoice, assetId: w.assetId, amount: 6 }],
      feeRate: 2,
    });
    await w.arrives('onchainSendBatch: 6 of 10', one, batch, 6);

    const steps = await w.invoiceFor(10);
    const begun = await wcall(w.sender, 'beginEnd.onchainSendBegin', {
      invoice: steps.invoice,
      assetId: w.assetId,
      amount: 13,
      feeRate: 2,
    });
    const signedPsbt = await wcall(w.sender, 'psbt.signPsbt', begun.psbt);
    const ended = await wcall(w.sender, 'beginEnd.onchainSendEnd', {
      signedPsbt,
    });
    expect(ended.batchTransferIdx).toBe(begun.batchTransferIdx);
    await w.arrives('begin/end: 13 of 10', steps, ended, 13);
  } finally {
    await w.close();
  }
});
