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
  scall,
  scallError,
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
  expect(await settled(page, assetId)).toBe(BigInt(ISSUED));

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
  // The end that submits gives rgb-lib's entropy (u64).
  expect(ended).toEqual({
    txid: begun.txid,
    batchTransferIdx: begun.batchTransferIdx,
    entropy: expect.any(BigInt),
  });
  // A repeated end reads the wallet's transfers, which keep no entropy.
  const repeated = {
    txid: ended.txid,
    batchTransferIdx: ended.batchTransferIdx,
  };

  // Submitted twice is still one operation.
  expect(await wcall(page, 'beginEnd.burnEnd', { signedPsbt })).toStrictEqual(
    repeated
  );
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
    async () => (await settled(page, assetId)) === BigInt(ISSUED - BURNED)
  );
  expect(await wcall(page, 'beginEnd.burnEnd', { signedPsbt })).toStrictEqual(
    repeated
  );
  const transfer = (await wcall(page, 'listTransfers', assetId)).find(
    (t) => t.txid === begun.txid
  );
  // The burned amount, not the change.
  expect(transfer).toMatchObject({
    kind: 'Burn',
    status: 'Settled',
    amount: BigInt(BURNED),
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

    // Another asset, for the expectedAssetId check of validateConsignment().
    const { assetId: otherAssetId } = await wcall(sender, 'issueAssetNia', {
      ticker: 'E2EO',
      name: 'E2E Other',
      precision: 0,
      amounts: [1],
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
    expect(typeof inflated.entropy).toBe('bigint');
    expect(
      await wcall(sender, 'beginEnd.inflateEnd', {
        signedPsbt: signedInflation,
      })
    ).toStrictEqual({
      txid: inflated.txid,
      batchTransferIdx: inflated.batchTransferIdx,
    });
    await settle(
      [sender],
      async () => (await settled(sender, assetId)) === BigInt(ISSUED + INFLATED)
    );

    const invoice = await wcall(receiver, 'onchainReceive', {
      minConfirmations: 1,
      durationSeconds: 3600,
      witness: false,
    });
    const begun = await wcall(sender, 'beginEnd.onchainSendBegin', {
      invoice: invoice.invoice,
      assetId,
      amount: SENT,
      feeRate: 2,
    });
    const signedSend = await sign(sender, begun.psbt);
    const sent = await wcall(sender, 'beginEnd.onchainSendEnd', {
      signedPsbt: signedSend,
    });
    expect(sent.txid).toMatch(HEX_32);
    // The begin named the batch transfer the end completed.
    expect(sent.batchTransferIdx).toBe(begun.batchTransferIdx);
    expect(typeof sent.entropy).toBe('bigint');
    // A repeated end comes from the transfers, without entropy.
    const sentAgain = {
      txid: sent.txid,
      batchTransferIdx: sent.batchTransferIdx,
    };
    expect(
      await wcall(sender, 'beginEnd.onchainSendEnd', { signedPsbt: signedSend })
    ).toStrictEqual(sentAgain);
    await settle([receiver, sender], async () => {
      const received = await wcall(receiver, 'listTransfers', assetId).catch(
        () => []
      );
      return received.some(
        (t) => t.recipientId === invoice.recipientId && t.status === 'Settled'
      );
    });
    expect(await settled(receiver, assetId)).toBe(BigInt(SENT));
    expect(
      await wcall(sender, 'beginEnd.onchainSendEnd', { signedPsbt: signedSend })
    ).toStrictEqual(sentAgain);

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

    // Without a wallet: each side inspects the consignment; the offchain
    // validation is unsupported. The terminal outputs hold the amount sent.
    for (const [page, c] of [
      [sender, sentConsignment],
      [receiver, receivedConsignment],
    ]) {
      const inspection = await scall(page, 'inspectConsignment', c);
      expect(inspection).toMatchObject({
        isTransfer: true,
        assetId,
        assetSchema: 'Ifa',
      });
      expect(inspection.witnesses.map((w) => w.txid)).toEqual([sent.txid]);
      const terminal = inspection.witnesses[0].operations
        .flatMap((o) => o.transitions)
        .flatMap((t) => t.outputs)
        .filter((o) => o.isTerminal && o.assignment.type === 'Fungible');
      expect(terminal.map((o) => o.assignment.amount)).toContain(BigInt(SENT));
      // rgb-lib-wasm 1.0.0-beta.8 removed the offchain validator.
      const validation = await scallError(
        page,
        'validateConsignmentOffchain',
        c,
        { txid: sent.txid, network: 'regtest' }
      );
      expect(validation.code).toBe('UNSUPPORTED_CAPABILITY');

      // validateConsignment() resolves the witness through the stand's
      // Esplora: mined, with the same inspection as inspectConsignment().
      const online = { network: 'regtest', indexerUrl: STAND.indexerUrl };
      const valid = await scall(page, 'validateConsignment', c, {
        ...online,
        expectedAssetId: assetId,
        inspect: 'terminals',
      });
      report('validateConsignment', valid);
      expect(valid).toMatchObject({
        valid: true,
        isTransfer: true,
        assetId,
        assetSchema: 'Ifa',
        warnings: [],
      });
      // The history has the inflation and the send, both mined.
      const witness = (result, txid) =>
        result.witnesses.find((w) => w.txid === txid);
      expect(valid.witnesses.map((w) => w.txid).sort()).toEqual(
        [inflated.txid, sent.txid].sort()
      );
      for (const w of valid.witnesses) {
        expect(w).toMatchObject({
          status: { type: 'mined' },
          fromConsignment: false,
        });
        expect(w.status.height).toBeGreaterThan(100);
        expect(w.status.timestamp).toBeGreaterThan(1_600_000_000);
      }
      expect(valid.inspection).toEqual(inspection);
      // The witness taken from the consignment, and a depth check.
      const offchain = await scall(page, 'validateConsignment', c, {
        ...online,
        txid: sent.txid.toUpperCase(),
        minConfirmations: 1,
      });
      expect(witness(offchain, sent.txid)).toEqual({
        txid: sent.txid,
        status: { type: 'tentative' },
        fromConsignment: true,
      });
      expect(witness(offchain, inflated.txid).status.type).toBe('mined');
      expect(offchain.warnings).toContainEqual({
        type: 'unsafeHistory',
        txids: [sent.txid],
      });
      expect(typeof offchain.safeHeight).toBe('number');
      // Not the asset or witness asked for: valid: false, not a rejection.
      expect(
        await scall(page, 'validateConsignment', c, {
          ...online,
          expectedAssetId: otherAssetId,
        })
      ).toMatchObject({ valid: false, error: 'asset_mismatch' });
      expect(
        await scall(page, 'validateConsignment', c, {
          ...online,
          txid: 'ab'.repeat(32),
        })
      ).toMatchObject({ valid: false, error: 'txid_not_found' });
    }
    // Bytes that are no consignment reject; so does an indexer that does not
    // answer.
    expect(
      (
        await scallError(receiver, 'validateConsignment', 'AAAA', {
          network: 'regtest',
          indexerUrl: STAND.indexerUrl,
        })
      ).code
    ).toBe('INVALID_PARAMS');
    const down = await scallError(
      receiver,
      'validateConsignment',
      receivedConsignment,
      {
        network: 'regtest',
        indexerUrl: 'http://127.0.0.1:59999/regtest/api',
      }
    );
    // rgb-lib reports it as InvalidIndexer, an argument error.
    expect(down.code).toBe('INVALID_PARAMS');
    expect(down.detail.message).toMatch(/^Invalid indexer/);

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

/** Aborts matching requests while `run` runs; they never leave the page. */
async function cutOff(page, matches, run) {
  let cut = 0;
  const handler = (route) => {
    if (!matches(route.request())) return route.fallback();
    cut += 1;
    return route.abort();
  };
  await page.route('**/*', handler);
  try {
    await run();
  } finally {
    await page.unroute('**/*', handler);
  }
  // The failure is the one this spec asked for.
  expect(cut).toBeGreaterThan(0);
}
const isBroadcast = (request) =>
  request.method() === 'POST' && request.url() === `${STAND.indexerUrl}/tx`;
/** A send's end makes this proxy call; its begin makes other ones. */
const isAckPrepare = (request) =>
  request.method() === 'POST' &&
  (request.postDataBuffer()?.includes('ack.prepare') ?? false);

test('H: a failed sendBtc or createUtxos reserves nothing, also after a reload', async ({
  page,
}) => {
  wirePageLogging(page);
  const { mnemonic, dataDir } = await bootWallet(page);
  const pending = () => wcall(page, 'beginEnd.listPendingVanillaTxs');

  // One UTXO, so anything left reserved makes the retry fail.
  await fund(await wcall(page, 'getAddress'));
  for (const [method, params] of [
    [
      'sendBtc',
      {
        address: await wcall(page, 'getAddress'),
        amount: 20_000,
        feeRate: 2,
      },
    ],
    ['createUtxos', { num: 2, size: 2000, feeRate: 2 }],
  ]) {
    // rgb-lib-wasm 1.0.0-beta.9 signs one-step calls in Rust, so
    // failNextSign (a JS signPsbt hook) cannot fail them any more; only the
    // lost-broadcast half stays here. A Rust-side signing failure is not
    // covered by e2e.
    await cutOff(page, isBroadcast, () => wcallError(page, method, params));
    expect(await pending()).toEqual([]);

    await page.reload();
    await bootWallet(page, { mnemonic, dataDir });
    expect(await pending()).toEqual([]);
    await wcall(page, method, params);
    await mine(1);
    await wcall(page, 'syncWallet');
  }
});

test('H: a failed inflate, burn or send leaves no transfer, also after a reload', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const contexts = [await browser.newContext(), await browser.newContext()];
  const [page, receiver] = await Promise.all(contexts.map((c) => c.newPage()));
  try {
    wirePageLogging(page);
    const { mnemonic, dataDir } = await bootWallet(page);
    await bootWallet(receiver);
    await fundAndCreateUtxos(page, 8);
    await fundAndCreateUtxos(receiver, 3);
    const { assetId } = await wcall(page, 'issueAssetIfa', {
      ticker: 'E2EF',
      name: 'E2E Failed Steps',
      precision: 0,
      amounts: [ISSUED],
      inflationAmounts: [INFLATED],
      rejectListUrl: null,
    });
    const history = async () =>
      (await wcall(page, 'listTransfers', assetId)).map((t) => [
        t.kind,
        t.status,
      ]);
    const { invoice } = await wcall(receiver, 'onchainReceive', {
      minConfirmations: 1,
      durationSeconds: 3600,
      witness: false,
    });

    // Each one needs the only allocation of its kind.
    let balance = BigInt(ISSUED);
    for (const [method, params, cut, change] of [
      [
        'inflate',
        { assetId, inflationAmounts: [INFLATED], feeRate: 2 },
        isBroadcast,
        INFLATED,
      ],
      [
        'burn',
        {
          assetId,
          amount: String(BURNED),
          burnRecipient: 'ab'.repeat(32),
          feeRate: 2,
          minConfirmations: 1,
        },
        isBroadcast,
        -BURNED,
      ],
      [
        'onchainSend',
        { invoice, assetId, amount: SENT, feeRate: 2 },
        isAckPrepare,
        -SENT,
      ],
    ]) {
      const before = await history();

      // rgb-lib-wasm 1.0.0-beta.9 signs one-step calls in Rust, so
      // failNextSign (a JS signPsbt hook) cannot fail them any more; only the
      // lost-broadcast half stays here. A Rust-side signing failure is not
      // covered by e2e.
      await cutOff(page, cut, () => wcallError(page, method, params));
      expect(await history()).toEqual(before);

      await page.reload();
      await bootWallet(page, { mnemonic, dataDir });
      expect(await history()).toEqual(before);
      const { txid } = await wcall(page, method, params);
      expect(txid).toMatch(HEX_32);

      balance += BigInt(change);
      // A broadcast can reach the mining node late: 8 rounds can be too few.
      await settle(
        [receiver, page],
        async () => (await settled(page, assetId)) === balance,
        20
      );
    }
    expect(await settled(receiver, assetId)).toBe(BigInt(SENT));
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
  }
});
