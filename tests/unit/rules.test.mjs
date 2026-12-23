// The input rules of ADR-0002's parity list, through the public engine: the
// WASM arguments each rule produces (with a fixed clock), and that a refused
// call reaches no runtime method at all, not even the lazy connect.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { ASSET_ID, KEYS, createFakeRuntime } from '../fake-rgb-lib-wasm.mjs';

const ONLINE = {
  indexerUrl: 'http://127.0.0.1:3002',
  proxyEndpoint: 'rpc://127.0.0.1:3000/json-rpc',
};
/** The fixed clock, in seconds. */
const NOW = 1_800_000_000;

function create({ keys = KEYS.mnemonic, ...fake } = {}) {
  const runtime = createFakeRuntime(fake);
  const engine = new RgbLibWeb({
    network: 'regtest',
    vssUrl: null,
    ...ONLINE,
    keys,
    runtime,
  });
  return { engine, runtime, names: () => runtime.calls.map((c) => c.name) };
}

async function ready(options) {
  const env = create(options);
  await env.engine.init();
  return env;
}

/** Fixes `Date.now()` for this test only. */
const clock = (t) => t.mock.timers.enable({ apis: ['Date'], now: NOW * 1000 });

const argsOf = (runtime, name) =>
  runtime.calls.find((c) => c.name === name)?.args;
/** The arguments of the one-step `send` (onchainSend) or of `sendBegin`. */
const sendArgs = (runtime) =>
  argsOf(runtime, 'send') ?? argsOf(runtime, 'sendBegin');
const SENDS = (n) => n === 'send' || n === 'sendBegin';

/** Rejects with `code` (and `message`, when given) and calls nothing. */
async function refused(env, run, code, message) {
  const before = env.names().length;
  await assert.rejects(run(), (error) => {
    assert.ok(isEngineError(error, code), `${error?.code}: ${error?.message}`);
    if (message !== undefined) assert.equal(error.message, message);
    return true;
  });
  assert.deepEqual(env.names().slice(before), []);
}

const invoice = (over = {}) => ({
  recipientId: 'utxob:recipient',
  assetSchema: 'Nia',
  assetId: ASSET_ID,
  assignment: 'Any',
  assignmentName: null,
  network: 'Regtest',
  expirationTimestamp: BigInt(NOW + 7200),
  transportEndpoints: ['rpc://proxy'],
  publicKey: 'pk',
  encryption: 'Required',
  unknownQueryParams: {},
  ...over,
});

describe('receive assignment rules', () => {
  const accepted = [
    [{ amount: 10 }, { Fungible: 10n }],
    [{}, 'Any'],
    [{ assignmentKind: 'Fungible', amount: 10 }, { Fungible: 10n }],
    [{ assignmentKind: 'InflationRight', amount: 3 }, { InflationRight: 3n }],
    [{ assignmentKind: 'NonFungible' }, 'NonFungible'],
    [{ assignmentKind: 'MintRight' }, 'MintRight'],
    [{ assignmentKind: 'Any' }, 'Any'],
  ];
  for (const [params, assignment] of accepted)
    it(`${JSON.stringify(params)} → ${JSON.stringify(assignment, (_, v) => (typeof v === 'bigint' ? `${v}n` : v))}`, async () => {
      for (const method of ['blindReceive', 'witnessReceive']) {
        const { engine, runtime } = await ready();
        await engine[method]({ assetId: ASSET_ID, ...params });
        assert.deepEqual(argsOf(runtime, method)[2], assignment, method);
      }
    });

  const rejectedKinds = [
    [{ assignmentKind: 'Fungible' }, 'Fungible receive requires amount'],
    [
      { assignmentKind: 'InflationRight' },
      'InflationRight receive requires amount',
    ],
    [
      { assignmentKind: 'NonFungible', amount: 1 },
      'NonFungible receive takes no amount',
    ],
    [
      { assignmentKind: 'MintRight', amount: 1 },
      'MintRight receive takes no amount',
    ],
    [{ assignmentKind: 'Any', amount: 1 }, 'Any receive takes no amount'],
    [{ assignmentKind: 'Bogus', amount: 1 }, 'Unknown assignmentKind: Bogus'],
    // Inherited keys of the rule table are not kinds.
    [
      { assignmentKind: 'constructor', amount: 1 },
      'Unknown assignmentKind: constructor',
    ],
    [
      { assignmentKind: '__proto__', amount: 1 },
      'Unknown assignmentKind: __proto__',
    ],
    [
      { assignmentKind: 'toString', amount: 1 },
      'Unknown assignmentKind: toString',
    ],
  ];
  for (const [params, message] of rejectedKinds)
    it(`refuses ${JSON.stringify(params)} before any call`, async () => {
      const env = await ready();
      await refused(
        env,
        () => env.engine.blindReceive({ assetId: ASSET_ID, ...params }),
        'INVALID_PARAMS',
        message
      );
    });

  it('the expiry is now + durationSeconds (default one day)', async (t) => {
    clock(t);
    const a = await ready();
    await a.engine.blindReceive({ assetId: ASSET_ID, amount: 1 });
    assert.equal(argsOf(a.runtime, 'blindReceive')[4], BigInt(NOW + 86400));
    const b = await ready();
    await b.engine.witnessReceive({
      assetId: ASSET_ID,
      amount: 1,
      durationSeconds: 60,
    });
    assert.equal(argsOf(b.runtime, 'witnessReceive')[4], BigInt(NOW + 60));
  });

  it('passes the full wire arguments', async (t) => {
    clock(t);
    const { engine, runtime } = await ready();
    await engine.blindReceive({
      assetId: ASSET_ID,
      amount: 5,
      minConfirmations: 2,
    });
    assert.deepEqual(argsOf(runtime, 'blindReceive').slice(1), [
      ASSET_ID,
      { Fungible: 5n },
      'Whatever',
      BigInt(NOW + 86400),
      [ONLINE.proxyEndpoint],
      2,
      null,
      null,
    ]);
  });
});

describe('engine-only receive options (rgb-lib-wasm beta.8)', () => {
  it('passes quota, receiveAmountPolicy and encryption', async () => {
    for (const method of ['blindReceive', 'witnessReceive']) {
      const { engine, runtime } = await ready();
      await engine[method]({
        assetId: ASSET_ID,
        amount: 5,
        quota: 3,
        receiveAmountPolicy: 'AtLeast',
        encryption: 'Optional',
      });
      const args = argsOf(runtime, method);
      assert.equal(args[3], 'AtLeast', method);
      assert.equal(args[7], 'Optional', method);
      assert.equal(args[8], 3, method);
    }
  });

  it('passes a witness address to reuse, and returns the address', async () => {
    const { engine, runtime } = await ready({
      overrides: {
        witnessReceive: async () => ({
          invoice: 'rgb:invoice',
          recipientId: 'wvout:x',
          expirationTimestamp: 1800000000n,
          batchTransferIdx: 4,
          publicKey: 'pk',
          address: 'bcrt1pfirst',
        }),
      },
    });
    const result = await engine.witnessReceive({
      assetId: ASSET_ID,
      address: 'bcrt1pfirst',
    });
    assert.equal(argsOf(runtime, 'witnessReceive')[9], 'bcrt1pfirst');
    assert.equal(result.address, 'bcrt1pfirst');
  });

  const refusals = [
    [
      'blindReceive',
      { amount: 1, quota: 0 },
      'quota must be an integer between 1 and 4294967295',
    ],
    [
      'blindReceive',
      { receiveAmountPolicy: 'Exact' },
      'receiveAmountPolicy Exact needs an amount',
    ],
    [
      'blindReceive',
      { amount: 1, receiveAmountPolicy: 'exact' },
      'receiveAmountPolicy must be one of Whatever, Exact, AtLeast',
    ],
    [
      'blindReceive',
      { amount: 1, encryption: 'None' },
      'encryption must be one of Required, Unsupported, Optional',
    ],
    [
      'blindReceive',
      { amount: 1, address: 'bcrt1pfirst' },
      'address is for a witness receive only',
    ],
    ['witnessReceive', { address: '' }, 'address must be a non-empty string'],
  ];
  for (const [method, params, message] of refusals)
    it(`${method} refuses ${JSON.stringify(params)} before any call`, async () => {
      const env = await ready();
      await refused(
        env,
        () => env.engine[method]({ assetId: ASSET_ID, ...params }),
        'INVALID_PARAMS',
        message
      );
    });
});

describe('onchainSend invoice rules', () => {
  /**
   * The one-step `send`'s arguments after the online handle: recipients,
   * donation, feeRate, minConfirmations, expiry, endpoint (no lockTime and
   * no dryRun: it is a real begin, sign and end in one call).
   */
  const begin = (runtime) => argsOf(runtime, 'send').slice(1, 7);

  it('passes a u64 blinding above 2^53 exactly', async (t) => {
    clock(t);
    const { engine, runtime } = await ready({ invoice: invoice() });
    await engine.onchainSend({
      invoice: 'rgb:x',
      amount: 10,
      feeRate: 3,
      witnessData: { amountSat: 1000, blinding: '18446744073709551615' },
    });
    assert.equal(
      begin(runtime)[0][ASSET_ID][0].witnessData.blinding,
      2n ** 64n - 1n
    );
  });

  it('refuses a blinding number above 2^53 before any call', async (t) => {
    clock(t);
    const env = await ready({ invoice: invoice() });
    await refused(
      env,
      () =>
        env.engine.onchainSend({
          invoice: 'rgb:x',
          amount: 10,
          feeRate: 3,
          witnessData: { amountSat: 1000, blinding: 2 ** 53 + 2 },
        }),
      'INVALID_AMOUNT'
    );
  });

  it('passes the full wire arguments for an Any invoice', async (t) => {
    clock(t);
    const { engine, runtime } = await ready({ invoice: invoice() });
    await engine.onchainSend({
      invoice: 'rgb:x',
      amount: 10,
      feeRate: 3,
      witnessData: { amountSat: 1000, blinding: 7 },
    });
    assert.deepEqual(begin(runtime), [
      {
        [ASSET_ID]: [
          {
            recipientId: 'utxob:recipient',
            witnessData: { amountSat: 1000n, blinding: 7n },
            assignment: { Fungible: 10n },
            transportEndpoints: ['rpc://proxy'],
            publicKey: 'pk',
            encryption: 'Required',
            expirationTimestamp: BigInt(NOW + 7200),
          },
        ],
      },
      false,
      3n,
      1,
      BigInt(NOW + 7200 - 600),
      ONLINE.proxyEndpoint,
    ]);
  });

  it('an invoice without expiry gets the default of one hour', async (t) => {
    clock(t);
    const { engine, runtime } = await ready({
      invoice: invoice({ expirationTimestamp: undefined }),
    });
    await engine.onchainSend({ invoice: 'rgb:x', amount: 10 });
    const args = begin(runtime);
    assert.equal(args[0][ASSET_ID][0].expirationTimestamp, null);
    assert.equal(args[4], BigInt(NOW + 3600));
  });

  it('an invoice must expire after now + 900 s (600 s margin, 300 s lead)', async (t) => {
    clock(t);
    const ok = await ready({
      invoice: invoice({ expirationTimestamp: BigInt(NOW + 901) }),
    });
    await ok.engine.onchainSend({ invoice: 'rgb:x', amount: 10 });
    assert.equal(begin(ok.runtime)[4], BigInt(NOW + 301));

    const late = await ready({
      invoice: invoice({ expirationTimestamp: BigInt(NOW + 900) }),
    });
    await assert.rejects(
      late.engine.onchainSend({ invoice: 'rgb:x', amount: 10 }),
      (e) =>
        isEngineError(e, 'INVALID_PARAMS') &&
        e.message === 'Invoice expires too soon'
    );
    assert.ok(!late.names().some(SENDS));
  });

  const refusals = [
    [
      'another network',
      { network: 'Mainnet' },
      {},
      'Invoice network does not match wallet',
    ],
    [
      'a different asset override',
      {},
      { assetId: 'rgb:other', amount: 1 },
      'Asset override does not match invoice',
    ],
    [
      'no asset anywhere',
      { assetId: undefined },
      { amount: 1 },
      'Asset ID is required',
    ],
    ['Any without amount', {}, {}, 'Amount is required'],
    [
      'an open Fungible invoice without amount',
      { assignment: { Fungible: 0n } },
      {},
      'Amount is required',
    ],
    [
      'an amount on a NonFungible invoice',
      { assignment: 'NonFungible' },
      { amount: 1 },
      'Amount override is incompatible with invoice',
    ],
  ];
  for (const [label, over, params, message] of refusals)
    it(`refuses ${label} without sendBegin`, async (t) => {
      clock(t);
      const { engine, names } = await ready({ invoice: invoice(over) });
      await assert.rejects(
        engine.onchainSend({ invoice: 'rgb:x', ...params }),
        (e) => isEngineError(e, 'INVALID_PARAMS') && e.message === message
      );
      assert.ok(!names().some(SENDS));
    });

  for (const step of ['onchainSend', 'onchainSendBegin'])
    it(`${step} refuses an open Fungible invoice without an amount before calling the runtime`, async (t) => {
      clock(t);
      const env = await ready({
        invoice: invoice({ assignment: { Fungible: 0n } }),
      });
      const run =
        step === 'onchainSend'
          ? env.engine.onchainSend({ invoice: 'rgb:x' })
          : env.engine.beginEnd.onchainSendBegin({ invoice: 'rgb:x' });
      await assert.rejects(
        run,
        (e) =>
          isEngineError(e, 'INVALID_PARAMS') &&
          e.message === 'Amount is required'
      );
      assert.ok(!env.names().some(SENDS));
    });

  for (const step of ['onchainSend', 'onchainSendBegin'])
    it(`${step} refuses an invoice with no transport endpoint (out of band) without sendBegin`, async (t) => {
      clock(t);
      const env = await ready({ invoice: invoice({ transportEndpoints: [] }) });
      const run =
        step === 'onchainSend'
          ? env.engine.onchainSend({ invoice: 'rgb:x', amount: 10 })
          : env.engine.beginEnd.onchainSendBegin({
              invoice: 'rgb:x',
              amount: 10,
            });
      await assert.rejects(run, (e) => {
        assert.ok(isEngineError(e, 'UNSUPPORTED_CAPABILITY'), e.message);
        assert.equal(e.operation, step);
        assert.match(e.message, /no transport endpoint.*out of band/);
        return true;
      });
      assert.ok(!env.names().some(SENDS));
    });

  for (const schema of ['Uda', 'Cfa']) {
    it(`decodeRGBInvoice reads a ${schema} invoice`, async () => {
      const { engine } = await ready({
        invoice: invoice({ assetSchema: schema }),
      });
      const decoded = await engine.decodeRGBInvoice({ invoice: 'rgb:x' });
      assert.equal(decoded.assetSchema, schema);
    });
  }

  it('onchainSend pays a Cfa invoice with the amount', async (t) => {
    clock(t);
    const env = await ready({ invoice: invoice({ assetSchema: 'Cfa' }) });
    await env.engine.onchainSend({ invoice: 'rgb:x', amount: 10 });
    const [, recipients] = sendArgs(env.runtime);
    assert.deepEqual(recipients[ASSET_ID][0].assignment, { Fungible: 10n });
  });

  for (const amount of [undefined, 1])
    it(`onchainSend moves the UDA token of an Any invoice (amount ${amount})`, async (t) => {
      clock(t);
      const env = await ready({ invoice: invoice({ assetSchema: 'Uda' }) });
      await env.engine.onchainSend({ invoice: 'rgb:x', amount });
      const [, recipients] = sendArgs(env.runtime);
      assert.equal(recipients[ASSET_ID][0].assignment, 'NonFungible');
    });

  it('onchainSend refuses another amount of a UDA', async (t) => {
    clock(t);
    const env = await ready({ invoice: invoice({ assetSchema: 'Uda' }) });
    await assert.rejects(
      env.engine.onchainSend({ invoice: 'rgb:x', amount: 10 }),
      (e) =>
        isEngineError(e, 'INVALID_PARAMS') &&
        /UDA is sent whole/.test(e.message)
    );
    assert.ok(!env.names().some(SENDS));
  });

  it("a blank invoice takes the schema from the wallet's own asset", async (t) => {
    clock(t);
    const env = await ready({
      invoice: invoice({ assetSchema: null, assetId: null }),
      overrides: {
        getAssetMetadata: () => ({
          assetSchema: 'Uda',
          name: 'Unique',
          precision: 0,
          ticker: 'UDA',
          details: null,
          timestamp: 1700000000n,
          initialSupply: 1n,
          maxSupply: 1n,
          knownCirculatingSupply: 1n,
          rejectList: null,
          linkedFromContract: null,
          linkedToContract: null,
          token: null,
          bridgeLocation: null,
        }),
      },
    });
    await env.engine.onchainSend({ invoice: 'rgb:x', assetId: ASSET_ID });
    const [, recipients] = sendArgs(env.runtime);
    assert.equal(recipients[ASSET_ID][0].assignment, 'NonFungible');
  });

  it('passes only the first of several transport endpoints (wasm allows one)', async (t) => {
    clock(t);
    const { engine, runtime } = await ready({
      invoice: invoice({
        transportEndpoints: ['rpc://first', 'rpc://second', 'rpc://third'],
      }),
    });
    await engine.onchainSend({ invoice: 'rgb:x', amount: 10 });
    assert.deepEqual(begin(runtime)[0][ASSET_ID][0].transportEndpoints, [
      'rpc://first',
    ]);
  });

  it('decodeRGBInvoice still shows every transport endpoint', async () => {
    const endpoints = ['rpc://first', 'rpc://second'];
    const { engine } = await ready({
      invoice: invoice({ transportEndpoints: endpoints }),
    });
    const decoded = await engine.decodeRGBInvoice({ invoice: 'rgb:x' });
    assert.deepEqual(decoded.transportEndpoints, endpoints);
  });

  const assignments = [
    [
      'a Fungible invoice without amount',
      { assignment: { Fungible: 10n } },
      {},
      { Fungible: 10n },
    ],
    [
      'a Fungible invoice with its amount',
      { assignment: { Fungible: 10n } },
      { amount: 10 },
      { Fungible: 10n },
    ],
    ['a NonFungible invoice', { assignment: 'NonFungible' }, {}, 'NonFungible'],
    [
      'an asset override on an invoice without asset',
      { assetId: undefined },
      { assetId: 'rgb:mine', amount: 2 },
      { Fungible: 2n },
    ],
  ];
  for (const [label, over, params, assignment] of assignments)
    it(`sends ${label}`, async (t) => {
      clock(t);
      const { engine, runtime } = await ready({ invoice: invoice(over) });
      await engine.onchainSend({ invoice: 'rgb:x', ...params });
      const [recipients] = begin(runtime);
      const [asset] = Object.keys(recipients);
      assert.equal(asset, params.assetId ?? ASSET_ID);
      assert.deepEqual(recipients[asset][0].assignment, assignment);
    });
});

describe('the amount of a fungible invoice, as rgb-lib', () => {
  const INVOICE_AMOUNT = 200_000n;
  const fungible = (over = {}) =>
    invoice({ assignment: { Fungible: INVOICE_AMOUNT }, ...over });
  const recipients = {
    Blinded: { invoice: {}, params: {} },
    Witness: {
      invoice: { recipientId: 'wvout:x' },
      params: { witnessData: { amountSat: 1000 } },
    },
  };
  const steps = {
    onchainSend: (engine, p) => engine.onchainSend(p),
    onchainSendBegin: (engine, p) => engine.beginEnd.onchainSendBegin(p),
    onchainSendBatch: (engine, { feeRate, ...p }) =>
      engine.onchainSendBatch({ recipients: [p], feeRate }),
    onchainSendBatchBegin: (engine, { feeRate, ...p }) =>
      engine.beginEnd.onchainSendBatchBegin({ recipients: [p], feeRate }),
  };
  /** The one recipient the wallet got. */
  const sent = (runtime) => sendArgs(runtime)[1][ASSET_ID][0];
  /** Rejects with INVALID_PARAMS and `message`; the wallet sends nothing. */
  async function noSend(env, run, message) {
    await assert.rejects(run(), (error) => {
      assert.ok(isEngineError(error, 'INVALID_PARAMS'), error?.message);
      assert.equal(error.message, message);
      return true;
    });
    assert.ok(!env.names().some(SENDS));
  }

  for (const [step, run] of Object.entries(steps))
    for (const [kind, r] of Object.entries(recipients))
      for (const [label, amount, expected] of [
        ['a lower', 100_000, 100_000n],
        ['the equal', 200_000, 200_000n],
        ['a higher', 300_000n, 300_000n],
        ['an omitted', undefined, INVOICE_AMOUNT],
      ])
        it(`${step} sends ${label} amount to a ${kind} recipient`, async (t) => {
          clock(t);
          const { engine, runtime } = await ready({
            invoice: fungible(r.invoice),
          });
          await run(engine, {
            invoice: 'rgb:x',
            ...(amount === undefined ? {} : { amount }),
            ...r.params,
          });
          const one = sent(runtime);
          assert.deepEqual(one.assignment, { Fungible: expected });
          // The invoice's recipient details are kept as they are.
          assert.equal(
            one.recipientId,
            r.invoice.recipientId ?? 'utxob:recipient'
          );
          assert.deepEqual(one.transportEndpoints, ['rpc://proxy']);
          assert.equal(one.publicKey, 'pk');
          assert.equal(one.encryption, 'Required');
          assert.equal(one.expirationTimestamp, BigInt(NOW + 7200));
        });

  for (const [label, amount] of [
    ['zero', 0],
    ['negative', -1],
    ['fractional', 1.5],
    ['above u64', '18446744073709551616'],
  ])
    it(`refuses a ${label} amount before any call`, async (t) => {
      clock(t);
      const env = await ready({ invoice: fungible() });
      await refused(
        env,
        () => env.engine.onchainSend({ invoice: 'rgb:x', amount }),
        'INVALID_AMOUNT'
      );
    });

  for (const [label, over, params, message] of [
    [
      'another network',
      { network: 'Mainnet' },
      {},
      'Invoice network does not match wallet',
    ],
    [
      'a different asset',
      {},
      { assetId: 'rgb:other' },
      'Asset override does not match invoice',
    ],
    [
      'an invoice that expires too soon',
      { expirationTimestamp: BigInt(NOW + 900) },
      {},
      'Invoice expires too soon',
    ],
  ])
    it(`keeps refusing ${label}`, async (t) => {
      clock(t);
      const env = await ready({ invoice: fungible(over) });
      await noSend(
        env,
        () =>
          env.engine.onchainSend({
            invoice: 'rgb:x',
            amount: 100_000,
            ...params,
          }),
        message
      );
    });

  it('does not change an open-amount or a non-fungible invoice', async (t) => {
    clock(t);
    const open = await ready({ invoice: invoice() });
    await open.engine.onchainSend({ invoice: 'rgb:x', amount: 7 });
    assert.deepEqual(sent(open.runtime).assignment, { Fungible: 7n });

    const openEmpty = await ready({ invoice: invoice() });
    await noSend(
      openEmpty,
      () => openEmpty.engine.onchainSend({ invoice: 'rgb:x' }),
      'Amount is required'
    );

    const nft = await ready({
      invoice: invoice({ assignment: 'NonFungible' }),
    });
    await noSend(
      nft,
      () => nft.engine.onchainSend({ invoice: 'rgb:x', amount: 1 }),
      'Amount override is incompatible with invoice'
    );
  });
});

describe('other parity rules', () => {
  it('an amount of 0 is refused by the u64 rule before any call', async () => {
    const env = await ready({ invoice: invoice() });
    await refused(
      env,
      () => env.engine.onchainSend({ invoice: 'rgb:x', amount: 0 }),
      'INVALID_AMOUNT',
      'amount must be at least 1'
    );
  });

  for (const [label, amount] of [
    ['an unsafe number', 2 ** 53 + 2],
    ['a negative bigint', -1n],
    ['a string with leading zeros', '010'],
    ['a value above u64::MAX', 2n ** 64n],
  ])
    it(`an amount that is ${label} is INVALID_AMOUNT before any call`, async () => {
      const env = await ready({ invoice: invoice() });
      await refused(
        env,
        () => env.engine.onchainSend({ invoice: 'rgb:x', amount }),
        'INVALID_AMOUNT'
      );
    });

  it('estimateFeeRate takes 1..65535 blocks', async () => {
    for (const blocks of [1, 65535]) {
      const { engine, runtime } = await ready();
      await engine.estimateFeeRate(blocks);
      assert.equal(argsOf(runtime, 'getFeeEstimation')[1], blocks);
    }
    // INVALID_CONFIG, as before ADR-0002: the bound check is shared with the
    // config (`integer()` in config.ts). Pinned here; see the ADR's open
    // questions before changing it.
    for (const blocks of [0, 65536, 1.5, -1]) {
      const env = await ready();
      await refused(
        env,
        () => env.engine.estimateFeeRate(blocks),
        'INVALID_CONFIG',
        'blocks must be an integer between 1 and 65535'
      );
    }
  });

  it('a watch-only wallet refuses every signing operation before any call', async () => {
    const env = create({
      keys: {
        accountXpubVanilla: KEYS.accountXpubVanilla,
        accountXpubColored: KEYS.accountXpubColored,
        masterFingerprint: KEYS.masterFingerprint,
      },
    });
    await env.engine.init();
    const calls = {
      createUtxos: () => env.engine.createUtxos({ num: 1 }),
      sendBtc: () =>
        env.engine.sendBtc({ address: 'a', amount: 1, feeRate: 1 }),
      inflate: () =>
        env.engine.inflate({ assetId: ASSET_ID, inflationAmounts: [1] }),
      onchainSend: () => env.engine.onchainSend({ invoice: 'rgb:x' }),
    };
    for (const run of Object.values(calls))
      await refused(env, run, 'UNSUPPORTED_CAPABILITY');
  });

  it('skipSync must be a boolean; true reads without connecting', async () => {
    const env = await ready();
    await refused(
      env,
      () => env.engine.getBtcBalance({ skipSync: 'yes' }),
      'INVALID_PARAMS'
    );
    await env.engine.getBtcBalance({ skipSync: true });
    assert.ok(!env.names().includes('goOnline'));
    assert.ok(!env.names().includes('sync'));
    await env.engine.getBtcBalance();
    assert.ok(env.names().includes('goOnline'));
  });
});
