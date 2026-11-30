/**
 * Scenario H — prepare, approve and submit as separate steps, on the `beginEnd`
 * and `psbt` carriers over the real runtime: a declined burn gives its inputs
 * back, an approved burn reports the exact fee of the transaction on chain, and
 * repeating an end step with the same signed PSBT returns the same result,
 * and its consignment can be exported (`getConsignment`). A declined BTC send
 * or UTXO creation gives its inputs back too, also after a reload.
 */
import { test, expect } from '@playwright/test';
import { getPsbtTxid } from '@utexo/rgb-sdk-core';
import { report, HEX_32 } from '@utexo/rgb-sdk-core/conformance';
import {
  bootWallet,
  fundAndCreateUtxos,
  settle,
  wcall,
  wcallError,
  wirePageLogging,
} from './client.mjs';
import { STAND, fund, mine } from './stand.mjs';

const ISSUED = 5000;
const INFLATED = 300;
const BURNED = 1200;
const SENT = 400;

const sign = (page, psbt) => wcall(page, 'psbt.signPsbt', psbt);
/** The outpoints a PSBT spends (fewer than 253 inputs), as hex. */
function psbtInputs(psbt) {
  const bytes = Buffer.from(psbt, 'base64');
  // Magic, key 0x00, then the transaction length (CompactSize) and version.
  const at = 7 + (bytes[7] === 0xfd ? 3 : 1) + 4;
  return Array.from({ length: bytes[at] }, (_, i) =>
    bytes.subarray(at + 1 + i * 41, at + 37 + i * 41).toString('hex')
  ).sort();
}
const settled = async (page, assetId) =>
  (await wcall(page, 'getAssetBalance', assetId)).settled;

test('H: a burn is prepared, declined or approved, and submitted once', async ({
  page,
}) => {
  test.setTimeout(300_000);
  wirePageLogging(page);
  await bootWallet(page);

  await fund(await wcall(page, 'getAddress'));
  const unsignedUtxos = await wcall(page, 'beginEnd.createUtxosBegin', {
    num: 8,
    size: 2000,
    feeRate: 2,
  });
  const created = await wcall(page, 'beginEnd.createUtxosEnd', {
    signedPsbt: await sign(page, unsignedUtxos),
  });
  expect(created).toBeGreaterThan(0);
  await mine(1);

  const { assetId } = await wcall(page, 'issueAssetIfa', {
    ticker: 'E2EB',
    name: 'E2E Begin End',
    precision: 0,
    amounts: [ISSUED],
    inflationAmounts: [INFLATED],
    rejectListUrl: null,
  });
  const burn = (amount) => ({
    assetId,
    amount: String(amount),
    burnRecipient: 'ab'.repeat(32),
    feeRate: 2,
    minConfirmations: 1,
  });

  // Declined: the inputs come back and the signed PSBT cannot be submitted.
  const declined = await wcall(page, 'beginEnd.burnBegin', burn(700));
  const declinedPsbt = await sign(page, declined.psbt);
  expect(
    await wcall(page, 'failTransfers', {
      batchTransferIdx: declined.batchTransferIdx,
    })
  ).toBe(true);
  const refused = await wcallError(page, 'beginEnd.burnEnd', {
    signedPsbt: declinedPsbt,
  });
  report('burnEnd of a declined burn', refused.detail);
  expect(refused.operation).toBe('burnEnd');
  expect(await settled(page, assetId)).toBe(ISSUED);

  // Approved: what was shown is what reaches the chain.
  const begun = await wcall(page, 'beginEnd.burnBegin', burn(BURNED));
  report('burnBegin', { ...begun, psbt: undefined });
  expect(begun.txid).toMatch(HEX_32);
  expect(await wcall(page, 'psbt.estimateFee', begun.psbt)).toEqual({
    fee: begun.fee,
    vbytes: begun.vbytes,
    feeRate: begun.feeRate,
  });
  const signedPsbt = await sign(page, begun.psbt);
  expect((await wcall(page, 'psbt.estimateFee', signedPsbt)).fee).toBe(
    begun.fee
  );

  const ended = await wcall(page, 'beginEnd.burnEnd', { signedPsbt });
  expect(ended).toEqual({
    txid: begun.txid,
    batchTransferIdx: begun.batchTransferIdx,
  });

  // Submitted twice is still one operation.
  expect(await wcall(page, 'beginEnd.burnEnd', { signedPsbt })).toEqual(ended);
  const listed = (await wcall(page, 'listTransfers', assetId)).filter(
    (t) => t.txid === begun.txid
  );
  expect(listed.length).toBe(1);

  const response = await fetch(`${STAND.indexerUrl}/tx/${begun.txid}`);
  expect(response.ok).toBe(true);
  const onChain = await response.json();
  report('burn on chain', { fee: onChain.fee, weight: onChain.weight });
  expect(onChain.fee).toBe(begun.fee);
  expect(Math.ceil(onChain.weight / 4)).toBe(begun.vbytes);

  await settle(
    [page],
    async () => (await settled(page, assetId)) === ISSUED - BURNED
  );
  expect(await wcall(page, 'beginEnd.burnEnd', { signedPsbt })).toEqual(ended);
  const transfer = (await wcall(page, 'listTransfers', assetId)).find(
    (t) => t.txid === begun.txid
  );
  // The burned amount, not the change.
  expect(transfer).toMatchObject({
    kind: 'Burn',
    status: 'Settled',
    amountBaseUnits: String(BURNED),
  });

  // The burn's consignment proves it (WebRGB's burn proof), as base64.
  const consignment = await wcall(page, 'getConsignment', assetId, begun.txid);
  report('getConsignment', { base64Length: consignment.length });
  expect(consignment).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
  expect(consignment.length).toBeGreaterThan(100);
  expect((await wcall(page, 'getBfaCapabilities')).consignment).toBe(true);
  // A txid without a transfer of the asset has no consignment.
  const unknown = await wcallError(
    page,
    'getConsignment',
    assetId,
    'cd'.repeat(32)
  );
  expect(unknown.code).toBe('CONSIGNMENT_NOT_FOUND');
  expect(unknown.operation).toBe('getConsignment');
});

test('H: inflate, send and sendBtc run as separate steps', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [sender, receiver] = await Promise.all(
    contexts.map((c) => c.newPage())
  );
  try {
    wirePageLogging(sender);
    wirePageLogging(receiver);
    await bootWallet(sender);
    await bootWallet(receiver);
    await fundAndCreateUtxos(sender, 8);
    await fundAndCreateUtxos(receiver, 8);
    const { assetId } = await wcall(sender, 'issueAssetIfa', {
      ticker: 'E2EC',
      name: 'E2E Other Pairs',
      precision: 0,
      amounts: [ISSUED],
      inflationAmounts: [INFLATED],
      rejectListUrl: null,
    });

    const unsignedInflation = await wcall(sender, 'beginEnd.inflateBegin', {
      assetId,
      inflationAmounts: [INFLATED],
      feeRate: 2,
    });
    const signedInflation = await sign(sender, unsignedInflation);
    const inflated = await wcall(sender, 'beginEnd.inflateEnd', {
      signedPsbt: signedInflation,
    });
    expect(
      await wcall(sender, 'beginEnd.inflateEnd', {
        signedPsbt: signedInflation,
      })
    ).toEqual(inflated);
    await settle(
      [sender],
      async () => (await settled(sender, assetId)) === ISSUED + INFLATED
    );

    const invoice = await wcall(receiver, 'onchainReceive', {
      minConfirmations: 1,
      durationSeconds: 3600,
      witness: false,
    });
    const unsignedSend = await wcall(sender, 'beginEnd.onchainSendBegin', {
      invoice: invoice.invoice,
      assetId,
      amount: SENT,
      feeRate: 2,
    });
    const signedSend = await sign(sender, unsignedSend);
    const sent = await wcall(sender, 'beginEnd.onchainSendEnd', {
      signedPsbt: signedSend,
    });
    expect(sent.txid).toMatch(HEX_32);
    expect(
      await wcall(sender, 'beginEnd.onchainSendEnd', { signedPsbt: signedSend })
    ).toEqual(sent);
    await settle([receiver, sender], async () => {
      const received = await wcall(receiver, 'listTransfers', assetId).catch(
        () => []
      );
      return received.some(
        (t) => t.recipientId === invoice.recipientId && t.status === 'Settled'
      );
    });
    expect(await settled(receiver, assetId)).toBe(SENT);
    expect(
      await wcall(sender, 'beginEnd.onchainSendEnd', { signedPsbt: signedSend })
    ).toEqual(sent);

    // Both sides read the consignment of the send by its txid: the sender the
    // one it sent, the receiver the one it received and validated.
    const sentConsignment = await wcall(
      sender,
      'getConsignment',
      assetId,
      sent.txid
    );
    const receivedConsignment = await wcall(
      receiver,
      'getConsignment',
      assetId,
      sent.txid
    );
    report('send consignments', {
      sent: sentConsignment.length,
      received: receivedConsignment.length,
    });
    for (const c of [sentConsignment, receivedConsignment]) {
      expect(c).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
      expect(c.length).toBeGreaterThan(100);
    }

    const unsignedBtc = await wcall(sender, 'beginEnd.sendBtcBegin', {
      address: await wcall(receiver, 'getAddress'),
      amount: 20_000,
      feeRate: 2,
    });
    const txid = await wcall(sender, 'beginEnd.sendBtcEnd', {
      signedPsbt: await sign(sender, unsignedBtc),
    });
    expect(txid).toMatch(HEX_32);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});

test('H: a declined BTC operation gives its inputs back, also after a reload', async ({
  page,
}) => {
  wirePageLogging(page);
  const { mnemonic, dataDir } = await bootWallet(page);
  const reopen = async () => {
    await page.reload();
    await bootWallet(page, { mnemonic, dataDir });
  };
  const pending = () => wcall(page, 'beginEnd.listPendingVanillaTxs');
  const abort = (txid) => wcall(page, 'beginEnd.abortPendingVanillaTx', txid);
  // The wallet's own address: an external one is not needed here.
  const send = {
    address: await wcall(page, 'getAddress'),
    amount: 20_000,
    feeRate: 2,
  };

  // One UTXO, so a begin reserves everything.
  await fund(await wcall(page, 'getAddress'));
  expect(await pending()).toEqual([]);

  for (const [type, begin] of [
    ['SendBtc', () => wcall(page, 'beginEnd.sendBtcBegin', send)],
    [
      'CreateUtxos',
      () =>
        wcall(page, 'beginEnd.createUtxosBegin', {
          num: 2,
          size: 2000,
          feeRate: 2,
        }),
    ],
  ]) {
    const psbt = await begin();
    const txid = getPsbtTxid(psbt);
    expect(await pending()).toEqual([{ txid, type }]);
    // Reserved, and failTransfers does not release it.
    await wcall(page, 'failTransfers', {});
    const refused = await wcallError(page, 'beginEnd.sendBtcBegin', send);
    expect(refused.code).toBe('INSUFFICIENT_FUNDS');

    await reopen();
    expect(await pending()).toEqual([{ txid, type }]);
    await abort(txid);
    // Abort resolved, so the release is already stored.
    await reopen();
    expect(await pending()).toEqual([]);
    expect(
      (await wcallError(page, 'beginEnd.abortPendingVanillaTx', txid)).code
    ).toBe('NATIVE_ERROR');

    const again = await begin();
    expect(psbtInputs(again)).toEqual(psbtInputs(psbt));
    await abort(getPsbtTxid(again));
  }

  // Two reviews: declining one leaves the other, which can still be sent.
  await fund(await wcall(page, 'getAddress'));
  await wcall(page, 'syncWallet');
  const first = await wcall(page, 'beginEnd.sendBtcBegin', send);
  const second = await wcall(page, 'beginEnd.sendBtcBegin', send);
  expect(psbtInputs(first)).not.toEqual(psbtInputs(second));
  await abort(getPsbtTxid(first));
  const kept = getPsbtTxid(second);
  expect(await pending()).toEqual([{ txid: kept, type: 'SendBtc' }]);
  const signedPsbt = await sign(page, second);
  expect(getPsbtTxid(signedPsbt)).toBe(kept);
  expect(await wcall(page, 'beginEnd.sendBtcEnd', { signedPsbt })).toBe(kept);
  expect(await pending()).toEqual([]);
  // Sent: there is nothing to abort.
  expect(
    (await wcallError(page, 'beginEnd.abortPendingVanillaTx', kept)).code
  ).toBe('NATIVE_ERROR');
});
