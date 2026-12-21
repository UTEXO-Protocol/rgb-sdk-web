import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runEngineConformanceChecks } from '@utexo/rgb-sdk-core/conformance';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb, generateKeys } from '../../dist/index.mjs';
import {
  ASSET_ID,
  KEYS,
  TXID,
  createFakeRuntime,
  rgbLibError,
} from '../fake-rgb-lib-wasm.mjs';

const expect = (actual) => ({
  toBe: (expected) => assert.equal(actual, expected),
  toContain: (expected) => assert.ok(actual.includes(expected)),
});

const ONLINE = {
  indexerUrl: 'http://127.0.0.1:3002',
  proxyEndpoint: 'rpc://127.0.0.1:3000/json-rpc',
};

function create({ params = {}, keys = KEYS.mnemonic, ...fake } = {}) {
  const runtime = createFakeRuntime(fake);
  const engine = new RgbLibWeb({
    network: 'regtest',
    // VSS has its own tests (vss.test.mjs); here it would add calls.
    vssUrl: null,
    ...params,
    keys,
    runtime,
  });
  return { engine, runtime, names: () => runtime.calls.map((c) => c.name) };
}

async function ready(options) {
  const env = create({ ...options, params: { ...ONLINE, ...options?.params } });
  await env.engine.init();
  return env;
}

async function rejects(promise, code, operation) {
  await assert.rejects(promise, (error) => {
    assert.ok(isEngineError(error, code), `${error?.code}: ${error?.message}`);
    if (operation) assert.equal(error.operation, operation);
    assert.equal(error.protocol, 'RGB_L1');
    return true;
  });
}

runEngineConformanceChecks({
  name: 'adapters/rgb-lib-wasm RgbLibWeb',
  engineClass: RgbLibWeb,
  createEngineSync: () => create().engine,
  // Core contract v2 call checks, over the fake runtime. The fake's
  // blindReceive invoice decodes as the one core asks for: 5 units.
  createEngine: async () =>
    (
      await ready({
        invoice: {
          recipientId: 'utxob:conformance',
          assetSchema: 'Nia',
          assetId: ASSET_ID,
          assignment: { Fungible: 5n },
          assignmentName: null,
          network: 'Regtest',
          expirationTimestamp: null,
          transportEndpoints: ['rpc://proxy'],
          publicKey: 'pk',
          encryption: 'Required',
          unknownQueryParams: {},
        },
      })
    ).engine,
  extensions: [
    'maintenance',
    'burn',
    'consignment',
    'assetMetadata',
    'indexerCheck',
    'receivedMint',
    'backupExport',
    'backupRestore',
    'vssBackup',
    'vssRestore',
    'vssBackupInfo',
  ],
  describe,
  it,
  expect,
});

describe('RgbLibWeb config and create()', () => {
  const isConfig = (e) => isEngineError(e, 'INVALID_CONFIG');

  it('takes exactly one of mnemonic or keys', () => {
    const runtime = createFakeRuntime();
    assert.throws(() => new RgbLibWeb(), isConfig);
    assert.throws(() => new RgbLibWeb(null), isConfig);
    assert.throws(
      () => new RgbLibWeb({ network: 'regtest', runtime }),
      isConfig
    );
    assert.throws(
      () =>
        new RgbLibWeb({
          network: 'regtest',
          mnemonic: KEYS.mnemonic,
          keys: KEYS.mnemonic,
          runtime,
        }),
      isConfig
    );
    assert.throws(
      () => new RgbLibWeb({ network: 'regtest', mnemonic: () => 'x', runtime }),
      isConfig
    );
  });

  it('create() returns an opened engine', async () => {
    const runtime = createFakeRuntime();
    const engine = await RgbLibWeb.create({
      network: 'regtest',
      mnemonic: KEYS.mnemonic,
      runtime,
      ...ONLINE,
    });
    assert.ok(engine instanceof RgbLibWeb);
    assert.ok(runtime.calls.some((c) => c.name === 'create'));
    assert.equal((await engine.getWalletIdentity()).network, 'regtest');
    await engine.destroy();
  });

  it('create() rethrows the init error and opens nothing', async () => {
    const runtime = createFakeRuntime();
    await rejects(
      RgbLibWeb.create({
        network: 'regtest',
        keys: () => {
          throw new Error('locked');
        },
        runtime,
      }),
      'KEYS_UNAVAILABLE',
      'init'
    );
    assert.equal(
      runtime.calls.some((c) => c.name === 'create'),
      false
    );
  });

  it('re-exports generateKeys from core', async () => {
    const keys = await generateKeys('regtest');
    assert.equal(keys.mnemonic.split(' ').length, 12);
    assert.ok(keys.accountXpubVanilla.startsWith('tpub'));
  });
});

describe('RgbLibWeb construction', () => {
  it('validates arguments and calls nothing in the runtime', () => {
    const { names } = create({ params: ONLINE });
    assert.deepEqual(names(), []);
  });

  it('rejects a runtime without the module API, bad keys and an Electrum indexer', () => {
    assert.throws(
      () =>
        new RgbLibWeb({
          network: 'regtest',
          mnemonic: KEYS.mnemonic,
          runtime: {},
        }),
      (e) => isEngineError(e, 'INVALID_CONFIG')
    );
    assert.throws(
      () => create({ keys: '  ' }),
      (e) => isEngineError(e, 'INVALID_CONFIG')
    );
    assert.throws(
      () => create({ params: { indexerUrl: 'ssl://electrum:50002' } }),
      (e) => isEngineError(e, 'UNSUPPORTED_CAPABILITY')
    );
  });
});

describe('RgbLibWeb lifecycle', () => {
  it('init opens the wallet with the derived keys and the RN wallet ID', async () => {
    const { engine, runtime } = create();
    await engine.init();
    const [created, keys] = runtime.calls.find((c) => c.name === 'create').args;
    assert.deepEqual(created, {
      dataDir: ':memory:',
      bitcoinNetwork: 'Regtest',
      databaseType: 'Sqlite',
      maxAllocationsPerUtxo: created.maxAllocationsPerUtxo,
      // rgb-lib-wasm rejects an empty list ("no supported schemas").
      supportedSchemas: ['Nia', 'Uda', 'Cfa', 'Ifa', 'Bfa'],
      allowRecklessSchemas: false,
      addressReuseVanilla: false,
      addressReuseColoredAuto: false,
    });
    assert.equal(keys.accountXpubVanilla, KEYS.accountXpubVanilla);
    assert.equal(keys.accountXpubColored, KEYS.accountXpubColored);
    assert.equal(keys.mnemonic, KEYS.mnemonic);
    assert.equal(keys.witnessVersion, 'Taproot');
    assert.equal(keys.vanillaKeychain, null);
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'restoreKeys').args.slice(2),
      ['Taproot']
    );
    const expectedId = createHash('sha256')
      .update(
        `regtest:taproot:${KEYS.accountXpubVanilla}:${KEYS.accountXpubColored}`
      )
      .digest('hex');
    assert.deepEqual(await engine.getWalletIdentity(), {
      id: expectedId,
      network: 'regtest',
      protocol: 'RGB_L1',
    });
  });

  it('maps utexo to the WASM signet', async () => {
    const { engine, runtime } = create({
      params: { network: 'utexo' },
      keys: KEYS.mnemonic,
    });
    await engine.init();
    assert.equal(
      runtime.calls.find((c) => c.name === 'create').args[0].bitcoinNetwork,
      'Signet'
    );
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'restoreKeys').args[0],
      'Signet'
    );
  });

  it('opens signet_custom as SignetCustom, with the React Native wallet ID', async () => {
    const { engine, runtime } = create({
      params: { network: 'signet_custom' },
      keys: KEYS.mnemonic,
    });
    await engine.init();
    await engine.checkIndexerUrl('http://esplora.test/api');
    const args = (name) => runtime.calls.find((c) => c.name === name).args;
    assert.equal(args('create')[0].bitcoinNetwork, 'SignetCustom');
    // The runtime reads the exact BitcoinNetwork name.
    assert.equal(args('restoreKeys')[0], 'SignetCustom');
    assert.equal(args('checkIndexerUrl')[1], 'SignetCustom');
    assert.equal(engine.getNetwork(), 'signet_custom');
    assert.deepEqual(await engine.getWalletIdentity(), {
      id: createHash('sha256')
        .update(
          `signet_custom:taproot:${KEYS.accountXpubVanilla}:${KEYS.accountXpubColored}`
        )
        .digest('hex'),
      network: 'signet_custom',
      protocol: 'RGB_L1',
    });
  });

  it('signet_custom needs an explicit indexer and proxy', async () => {
    const { indexerUrl, proxyEndpoint } = ONLINE;
    for (const params of [{ indexerUrl }, { proxyEndpoint }])
      assert.throws(
        () => create({ params: { network: 'signet_custom', ...params } }),
        (error) => isEngineError(error, 'INVALID_CONFIG')
      );
    for (const network of ['signetcustom', 'signet-custom', 'SignetCustom'])
      assert.throws(
        () => create({ params: { network } }),
        (error) => isEngineError(error, 'INVALID_CONFIG')
      );

    const { engine, names } = create({ params: { network: 'signet_custom' } });
    await engine.init();
    await rejects(engine.getBtcBalance(), 'WALLET_OFFLINE', 'getBtcBalance');
    await rejects(engine.unlock(), 'INVALID_CONFIG');
    assert.ok(!names().includes('goOnline'));
    await engine.unlock({ indexerUrl, proxyEndpoint });
    assert.ok(names().includes('goOnline'));
  });

  it('keeps custom signet invoices apart from signet and utexo', async () => {
    for (const [network, wasmNetwork, decoded, ownNetwork] of [
      ['signet_custom', 'SignetCustom', 'signet_custom', true],
      ['signet_custom', 'Signet', 'signet', false],
      ['utexo', 'Signet', 'signet', true],
      ['utexo', 'SignetCustom', 'signet_custom', false],
      ['signet', 'SignetCustom', 'signet_custom', false],
    ]) {
      const { engine, names } = await ready({
        params: { network },
        invoice: {
          recipientId: 'utxob:recipient',
          assetSchema: 'Nia',
          assetId: ASSET_ID,
          assignment: 'Any',
          assignmentName: null,
          network: wasmNetwork,
          expirationTimestamp: BigInt(Math.floor(Date.now() / 1000) + 7200),
          transportEndpoints: ['rpc://proxy'],
          publicKey: 'pk',
          encryption: 'Required',
          unknownQueryParams: {},
        },
      });
      const data = await engine.decodeRGBInvoice({ invoice: 'rgb:x' });
      assert.equal(data.network, decoded);
      const send = engine.onchainSend({
        invoice: 'rgb:x',
        amount: 10,
        feeRate: 2,
      });
      if (ownNetwork) await send;
      else await rejects(send, 'INVALID_PARAMS', 'onchainSend');
      assert.equal(names().includes('send'), ownNetwork);
    }
  });

  it('operations before init reject with WALLET_NOT_INITIALIZED', async () => {
    const { engine } = create();
    await rejects(engine.getAddress(), 'WALLET_NOT_INITIALIZED', 'getAddress');
  });

  it('regtest without connection settings rejects online work with WALLET_OFFLINE', async () => {
    const { engine, names } = create();
    await engine.init();
    await rejects(engine.getBtcBalance(), 'WALLET_OFFLINE', 'getBtcBalance');
    assert.ok(!names().includes('goOnline'));
    // skipSync: true reads stay offline.
    const balance = await engine.getBtcBalance({ skipSync: true });
    assert.deepEqual(balance.vanilla, { settled: 5, future: 5, spendable: 5 });
  });

  it('signet: the UTEXO sandbox Esplora and proxy by default', async () => {
    const { engine, runtime } = create({ params: { network: 'signet' } });
    await engine.init();
    await engine.blindReceive({ assetId: 'rgb:fake-asset', amount: 1 });
    const online = runtime.calls.find((c) => c.name === 'goOnline').args[0];
    assert.deepEqual(online.indexerConfig, {
      Esplora: { url: 'https://sandbox.esplora-01.mint.utexo.com' },
    });
    const receive = runtime.calls.find((c) => c.name === 'blindReceive');
    assert.deepEqual(receive.args[5], [
      'rpcs://sandbox.rgb-proxy.utexo.com/json-rpc',
    ]);
  });

  it('connects lazily once, with Esplora options', async () => {
    const { engine, runtime, names } = await ready();
    await Promise.all([engine.getBtcBalance(), engine.listUnspents()]);
    assert.equal(names().filter((n) => n === 'goOnline').length, 1);
    const options = runtime.calls.find((c) => c.name === 'goOnline').args[0];
    assert.deepEqual(options.indexerConfig, {
      Esplora: { url: ONLINE.indexerUrl },
    });
    assert.equal(options.skipConsistencyCheck, false);
    // React Native's online options.
    assert.equal(options.vanillaSyncLookback, 20);
    assert.equal(options.failedWitnessReceiveGraceSecs, 86400);
    // The beta.5 reads sync themselves (skipSync: false).
    assert.deepEqual(names().slice(-2), ['getBtcBalance', 'listUnspents']);
    const balance = runtime.calls.find((c) => c.name === 'getBtcBalance');
    assert.notEqual(balance.args[0], null);
    assert.equal(balance.args[1], false);
  });

  it('unlock with a different config after connecting is WALLET_CONFIG_MISMATCH', async () => {
    const { engine } = await ready();
    await engine.unlock();
    await rejects(
      engine.unlock({ indexerUrl: 'http://other:3002' }),
      'WALLET_CONFIG_MISMATCH',
      'unlock'
    );
  });

  it('serializes overlapping calls (the WASM wallet cannot reenter)', async () => {
    const { engine } = await ready();
    await Promise.all([
      engine.syncWallet(),
      engine.refreshWallet(),
      engine.estimateFeeRate(1),
      engine.listTransactions(),
    ]);
  });

  it('destroy flushes, frees and then rejects new work', async () => {
    const { engine, names } = await ready();
    await engine.destroy();
    assert.deepEqual(names().slice(-2), ['flush', 'free']);
    assert.equal(engine.isDisposed(), true);
    await rejects(engine.getAddress(), 'WALLET_DISPOSED', 'getAddress');
    await engine.destroy();
  });

  it('a failed flush keeps the wallet so destroy can be retried', async () => {
    let fail = true;
    const { engine, names } = await ready({
      overrides: {
        flush: async () => {
          if (fail) throw 'IndexedDB write failed';
        },
      },
    });
    await rejects(engine.destroy(), 'NATIVE_ERROR', 'destroy');
    assert.ok(!names().includes('free'));
    fail = false;
    await engine.destroy();
    assert.equal(engine.isDisposed(), true);
  });
});

describe('RgbLibWeb mapping', () => {
  it('maps RGB amounts as exact bigints and sats as numbers', async () => {
    const { engine } = await ready();
    const unspents = await engine.listUnspents({ skipSync: true });
    assert.equal(unspents[0].utxo.btcAmount, 1000);
    assert.deepEqual(unspents[0].rgbAllocations[0].assignment, {
      type: 'Fungible',
      amount: 10n,
    });
    assert.deepEqual(await engine.getBtcBalance({ skipSync: true }), {
      vanilla: { settled: 5, future: 5, spendable: 5 },
      colored: { settled: 7, future: 7, spendable: 7 },
    });
  });

  // Contract v2: no AMOUNT_OVERFLOW for RGB amounts, at any u64.
  for (const [label, n] of [
    ['2^53', 2n ** 53n],
    ['2^53 + 1', 2n ** 53n + 1n],
    ['u64::MAX', 2n ** 64n - 1n],
  ])
    it(`returns RGB amounts of ${label} exactly`, async () => {
      const exact = { settled: n, future: n, spendable: n };
      const { engine } = await ready({
        overrides: {
          getAssetBalance: () => exact,
          listAssets: () => ({
            nia: [
              {
                assetId: ASSET_ID,
                ticker: 'BIG',
                name: 'Big',
                details: null,
                precision: 0,
                issuedSupply: n,
                timestamp: 1n,
                addedAt: 1n,
                balance: exact,
                media: null,
              },
            ],
            uda: null,
            cfa: null,
            ifa: null,
            bfa: [],
          }),
          listTransfers: () => [
            {
              idx: 1,
              batchTransferIdx: 1,
              createdAt: 1n,
              updatedAt: 1n,
              status: 'Settled',
              requestedAssignment: null,
              receiveAmountPolicy: null,
              assignments: [{ Fungible: n }],
              kind: 'Issuance',
              txid: null,
              recipientId: null,
              receiveUtxo: null,
              changeUtxos: [],
              expirationTimestamp: null,
              transportEndpoints: [],
              senderTransportEndpoint: null,
              invoiceString: null,
              psbt: null,
              burnReason: null,
            },
          ],
        },
      });
      assert.deepEqual(await engine.getAssetBalance(ASSET_ID), exact);
      const [asset] = (await engine.listAssets()).nia;
      assert.equal(asset.issuedSupply, n);
      assert.deepEqual(asset.balance, exact);
      const [transfer] = await engine.listTransfers();
      assert.equal(transfer.amount, n);
      assert.deepEqual(transfer.assignments, [{ type: 'Fungible', amount: n }]);
    });

  it('lists transfers of any asset and keeps the change UTXO', async () => {
    const { engine, runtime } = await ready();
    const [transfer] = await engine.listTransfers();
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'listTransfers').args,
      ['AnyOrNone', 'All']
    );
    assert.deepEqual(transfer.changeUtxos, [{ txid: TXID, vout: 1 }]);
    assert.equal(transfer.amount, 10n);
    assert.equal('amountBaseUnits' in transfer, false);
    assert.equal(transfer.expiration, 1700003600);
    await engine.listTransfers(ASSET_ID);
    assert.deepEqual(runtime.calls.at(-1).args, [{ Id: ASSET_ID }, 'All']);
  });

  it('lists assets into the contract buckets', async () => {
    const { engine } = await ready();
    const assets = await engine.listAssets();
    assert.equal(assets.nia[0].issuedSupply, 1000n);
    assert.equal(assets.nia[0].ticker, 'FAKE');
    // beta.9: IFA and BFA may have no ticker; null, not undefined or ''.
    assert.equal(assets.ifa[0].ticker, null);
    assert.equal(assets.bfa[0].ticker, null);
    assert.deepEqual([assets.cfa, assets.uda], [[], []]);
  });

  it('refresh passes assetId, filter and skipSync to rgb-lib (C5)', async () => {
    const { engine, runtime } = await ready();
    await engine.refresh();
    // Every rgb-lib RefreshTransferStatus (core RefreshFilterStatus).
    const filter = [
      { status: 'WaitingCounterparty', incoming: true },
      { status: 'WaitingSafeHeight', incoming: false },
      { status: 'WaitingBroadcast', incoming: true },
      { status: 'WaitingConfirmations', incoming: false },
    ];
    await engine.refresh({ assetId: ASSET_ID, filter, skipSync: true });
    await engine.refreshWallet();
    const calls = runtime.calls
      .filter((c) => c.name === 'refresh')
      .map((c) => c.args.slice(1, 4));
    assert.deepEqual(calls, [
      [null, [], false],
      [ASSET_ID, filter, true],
      [null, [], false],
    ]);
  });

  for (const [label, options] of [
    [
      'a status rgb-lib refresh does not take',
      { filter: [{ status: 'Initiated', incoming: true }] },
    ],
    ['a settled status', { filter: [{ status: 'Settled', incoming: true }] }],
    [
      'a missing incoming flag',
      { filter: [{ status: 'WaitingCounterparty' }] },
    ],
    ['a filter that is no array', { filter: 'WaitingCounterparty' }],
    ['an empty assetId', { assetId: '' }],
  ])
    it(`refresh rejects ${label} with INVALID_PARAMS before any call`, async () => {
      const { engine, names } = create({ params: ONLINE });
      await rejects(
        engine.refresh({ skipSync: true, ...options }),
        'INVALID_PARAMS',
        'refresh'
      );
      assert.deepEqual(names(), []);
    });

  it('maps the refresh Map with RGB_LIB_ failure names', async () => {
    const { engine } = await ready();
    const result = await engine.refresh();
    assert.deepEqual(result.transfers[1], {
      updatedStatus: 'Settled',
      failure: undefined,
    });
    assert.equal(result.transfers[2].failure.name, 'RGB_LIB_InvalidInvoice');
  });

  it('maps rgb-lib-wasm string rejections to codes', async () => {
    const { engine } = await ready({
      overrides: {
        sendBtc: async () => {
          throw "Insufficient bitcoin funds: needed '10', available '1'";
        },
      },
    });
    await rejects(
      engine.sendBtc({ address: 'bcrt1q', amount: 10, feeRate: 1 }),
      'INSUFFICIENT_FUNDS',
      'sendBtc'
    );
  });
});

describe('RgbLibWeb operations', () => {
  it("createUtxos and sendBtc are rgb-lib-wasm's one-step calls", async () => {
    const { engine, runtime, names } = await ready();
    assert.equal(await engine.createUtxos({ num: 2, feeRate: 3 }), 3);
    const utxos = runtime.calls.find((c) => c.name === 'createUtxos').args;
    // online, upTo, exact, num, size, feeRate, skipSync, signal
    assert.equal(utxos.length, 8);
    assert.deepEqual(utxos.slice(1, 7), [true, false, 2, null, 3n, false]);
    assert.equal(names().at(-1), 'createUtxos');
    assert.equal(
      await engine.sendBtc({ address: 'bcrt1q', amount: 500, feeRate: 2 }),
      TXID
    );
    const btc = runtime.calls.find((c) => c.name === 'sendBtc').args;
    // online, address, amount, feeRate, skipSync, signal
    assert.equal(btc.length, 6);
    assert.deepEqual(btc.slice(1, 5), ['bcrt1q', 500n, 2n, false]);
    assert.ok(!names().some((n) => /Begin$|End$|^signPsbt$/.test(n)));
  });

  it('blindReceive sends the proxy, an expiry and a Fungible assignment', async () => {
    const { engine, runtime } = await ready();
    const before = Math.floor(Date.now() / 1000);
    const data = await engine.blindReceive({ assetId: ASSET_ID, amount: 10 });
    const args = runtime.calls.find((c) => c.name === 'blindReceive').args;
    assert.deepEqual(args[2], { Fungible: 10n });
    assert.equal(args[3], 'Whatever');
    assert.ok(args[4] >= BigInt(before + 86400));
    assert.deepEqual(args[5], [ONLINE.proxyEndpoint]);
    assert.equal(data.batchTransferIdx, 4);
    assert.equal(typeof data.expirationTimestamp, 'number');
  });

  it('a receive takes an absolute expirationTimestamp and transportEndpoints (C6)', async () => {
    const { engine, runtime } = await ready();
    const at = Math.floor(Date.now() / 1000) + 600;
    await engine.witnessReceive({
      amount: 5n,
      expirationTimestamp: at,
      durationSeconds: 99999,
      transportEndpoints: ['rpcs://other.example/json-rpc'],
    });
    const args = runtime.calls.find((c) => c.name === 'witnessReceive').args;
    assert.deepEqual(args[2], { Fungible: 5n });
    assert.equal(args[4], BigInt(at));
    assert.deepEqual(args[5], ['rpcs://other.example/json-rpc']);
  });

  for (const [label, over] of [
    ['an empty endpoint list', { transportEndpoints: [] }],
    ['two endpoints', { transportEndpoints: ['rpc://a', 'rpc://b'] }],
    ['an endpoint that is no string', { transportEndpoints: [1] }],
    [
      'endpoints with outOfBand',
      { transportEndpoints: ['rpc://a'], outOfBand: true },
    ],
    ['a fractional expiry', { expirationTimestamp: 1.5 }],
    ['an expiry of 0', { expirationTimestamp: 0 }],
    [
      'an expiry in the past',
      { expirationTimestamp: Math.floor(Date.now() / 1000) - 60 },
    ],
    [
      'an expiry more than ten years ahead',
      {
        expirationTimestamp:
          Math.floor(Date.now() / 1000) + 10 * 365 * 86400 + 3600,
      },
    ],
  ])
    it(`a receive with ${label} is INVALID_PARAMS before any call`, async () => {
      const { engine, names } = await ready();
      const before = names().length;
      await rejects(
        engine.blindReceive({ amount: 1, ...over }),
        'INVALID_PARAMS',
        'blindReceive'
      );
      assert.equal(names().length, before);
    });

  it('a receive with expirationTimestamp does not read durationSeconds', async () => {
    const { engine, runtime } = await ready();
    const at = Math.floor(Date.now() / 1000) + 600;
    await engine.blindReceive({
      amount: 1,
      expirationTimestamp: at,
      durationSeconds: -1,
    });
    const args = runtime.calls.find((c) => c.name === 'blindReceive').args;
    assert.equal(args[4], BigInt(at));
  });

  it('a receive names rgb-lib in the one-endpoint refusal', async () => {
    const { engine } = await ready();
    await assert.rejects(
      engine.blindReceive({ transportEndpoints: ['rpc://a', 'rpc://b'] }),
      (e) =>
        isEngineError(e, 'INVALID_PARAMS') && /^rgb-lib takes/.test(e.message)
    );
  });

  it('onchainSend checks the invoice and sends one recipient', async () => {
    const exp = BigInt(Math.floor(Date.now() / 1000) + 7200);
    const { engine, runtime, names } = await ready({
      invoice: {
        recipientId: 'utxob:recipient',
        assetSchema: 'Nia',
        assetId: ASSET_ID,
        assignment: 'Any',
        assignmentName: null,
        network: 'Regtest',
        expirationTimestamp: exp,
        transportEndpoints: ['rpc://proxy'],
        publicKey: 'pk',
        encryption: 'Required',
        unknownQueryParams: {},
      },
    });
    const result = await engine.onchainSend({
      invoice: 'rgb:invoice',
      amount: 10,
      feeRate: 2,
    });
    assert.deepEqual(result, { txid: TXID, batchTransferIdx: 9, entropy: 7n });
    const send = runtime.calls.find((c) => c.name === 'send').args;
    // online, recipientMap, donation, feeRate, minConfirmations,
    // expirationTimestamp, senderTransportEndpoint, signal
    assert.equal(send.length, 8);
    const recipient = send[1][ASSET_ID][0];
    assert.deepEqual(recipient.assignment, { Fungible: 10n });
    assert.equal(recipient.expirationTimestamp, exp);
    assert.equal(send[5], exp - 600n);
    assert.equal(send[6], ONLINE.proxyEndpoint);
    assert.equal(names().at(-1), 'send');
  });

  it('onchainSend refuses an invoice for another network', async () => {
    const { engine, names } = await ready({
      invoice: {
        recipientId: 'r',
        assetSchema: null,
        assetId: ASSET_ID,
        assignment: { Fungible: 10n },
        assignmentName: null,
        network: 'Mainnet',
        expirationTimestamp: null,
        transportEndpoints: [],
        publicKey: null,
        encryption: 'Required',
        unknownQueryParams: {},
      },
    });
    await rejects(
      engine.onchainSend({ invoice: 'rgb:x', feeRate: 1 }),
      'INVALID_PARAMS',
      'onchainSend'
    );
    assert.ok(!names().some((n) => n === 'send' || n === 'sendBegin'));
  });

  it('decodeRGBInvoice maps the invoice data', async () => {
    const { engine } = await ready({
      invoice: {
        recipientId: 'r',
        assetSchema: 'Nia',
        assetId: ASSET_ID,
        assignment: { Fungible: 10n },
        assignmentName: null,
        network: 'Regtest',
        expirationTimestamp: 1700000000n,
        transportEndpoints: ['rpc://proxy'],
        publicKey: null,
        encryption: 'Optional',
        unknownQueryParams: { z: '1', a: '2' },
      },
    });
    const data = await engine.decodeRGBInvoice({ invoice: 'rgb:x' });
    assert.equal(data.network, 'regtest');
    assert.equal(data.expirationTimestamp, 1700000000);
    assert.deepEqual(data.unknownQueryParams, { a: '2', z: '1' });
  });

  it('issues NIA with BigInt amounts', async () => {
    const { engine, runtime } = await ready();
    const asset = await engine.issueAssetNia({
      ticker: 'T',
      name: 'N',
      precision: 0,
      amounts: [5, 6],
    });
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'issueAssetNia').args[3],
      [5n, 6n]
    );
    assert.equal(asset.issuedSupply, 11n);
  });

  it('issues NIA with amounts as number, bigint and decimal string', async () => {
    const { engine, runtime } = await ready();
    await engine.issueAssetNia({
      ticker: 'T',
      name: 'N',
      precision: 0,
      amounts: [1, 2n ** 53n + 1n, '9007199254740993'],
    });
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'issueAssetNia').args[3],
      [1n, 2n ** 53n + 1n, 2n ** 53n + 1n]
    );
  });

  it('issues NIA up to a total of u64::MAX, and not above', async () => {
    const max = 2n ** 64n - 1n;
    const { engine, runtime, names } = await ready();
    const asset = await engine.issueAssetNia({
      ticker: 'T',
      name: 'N',
      precision: 0,
      amounts: [max - 1n, 1],
    });
    assert.equal(asset.issuedSupply, max);
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'issueAssetNia').args[3],
      [max - 1n, 1n]
    );
    const before = names().length;
    for (const amounts of [[max, 1], [0], [2 ** 53], ['01'], [-1n]])
      await rejects(
        engine.issueAssetNia({ ticker: 'T', name: 'N', precision: 0, amounts }),
        'INVALID_AMOUNT',
        'issueAssetNia'
      );
    assert.equal(names().length, before);
  });
});

describe('RgbLibWeb onchainSendBatch (C4)', () => {
  const OTHER = 'rgb:other-asset';
  const exp = () => BigInt(Math.floor(Date.now() / 1000) + 7200);
  const invoiceOf = (over = {}) => ({
    recipientId: 'utxob:one',
    assetSchema: 'Nia',
    assetId: ASSET_ID,
    assignment: 'Any',
    assignmentName: null,
    network: 'Regtest',
    expirationTimestamp: null,
    transportEndpoints: ['rpc://proxy'],
    publicKey: 'pk',
    encryption: 'Required',
    unknownQueryParams: {},
    ...over,
  });
  /** Invoices by string: `rgb:<recipientId>` → its data. */
  const invoices = (byString) => (value) => {
    const data = byString[value];
    if (!data) throw new Error(`unknown invoice ${value}`);
    return data;
  };
  /** The one-step `send` (or `sendBegin`, for onchainSendBatchBegin). */
  const sendArgsOf = (runtime) =>
    runtime.calls.find((c) => c.name === 'send' || c.name === 'sendBegin').args;
  const sendMapOf = (runtime) => sendArgsOf(runtime)[1];

  it('groups the recipients of one asset into one entry and sends once', async () => {
    const soon = exp();
    const { engine, runtime, names } = await ready({
      invoice: invoices({
        'rgb:a': invoiceOf({ recipientId: 'utxob:a' }),
        'rgb:b': invoiceOf({
          recipientId: 'utxob:b',
          assignment: { Fungible: 7n },
          expirationTimestamp: soon,
        }),
        'rgb:c': invoiceOf({ recipientId: 'utxob:c', assetId: OTHER }),
      }),
    });
    const result = await engine.onchainSendBatch({
      recipients: [
        { invoice: 'rgb:a', amount: 2n ** 53n + 1n },
        { invoice: 'rgb:c', amount: '5' },
        { invoice: 'rgb:b' },
      ],
      feeRate: 3,
      donation: true,
    });
    assert.deepEqual(result, { txid: TXID, batchTransferIdx: 9, entropy: 7n });
    const begin = sendArgsOf(runtime);
    const map = begin[1];
    assert.deepEqual(Object.keys(map), [ASSET_ID, OTHER]);
    assert.deepEqual(
      map[ASSET_ID].map((r) => [r.recipientId, r.assignment]),
      [
        ['utxob:a', { Fungible: 2n ** 53n + 1n }],
        ['utxob:b', { Fungible: 7n }],
      ]
    );
    assert.deepEqual(map[OTHER][0].assignment, { Fungible: 5n });
    // the one-step send: donation, feeRate, minConfirmations, expiry, endpoint
    assert.deepEqual(begin.slice(2, 7), [
      true,
      3n,
      1,
      soon - 600n,
      ONLINE.proxyEndpoint,
    ]);
    assert.equal(names().at(-1), 'send');
  });

  it('takes an explicit expirationTimestamp', async () => {
    const at = Math.floor(Date.now() / 1000) + 1800;
    const { engine, runtime } = await ready({ invoice: invoiceOf() });
    await engine.onchainSendBatch({
      recipients: [{ invoice: 'rgb:a', amount: 1 }],
      expirationTimestamp: at,
    });
    assert.equal(sendArgsOf(runtime)[5], BigInt(at));
  });

  // rgb-lib's bounds (core validateSendExpiration): now + 300 s to ten
  // years, and 600 s before the earliest invoice expiry unless a donation.
  const now = () => Math.floor(Date.now() / 1000);
  for (const [label, over, invoiceAt] of [
    ['an expiry under 300 s from now', { expirationTimestamp: now() + 100 }],
    ['an expiry in the past', { expirationTimestamp: now() - 60 }],
    [
      'an expiry more than ten years ahead',
      { expirationTimestamp: now() + 10 * 365 * 86400 + 3600 },
    ],
    [
      'an expiry less than 600 s before the invoice expires',
      { expirationTimestamp: now() + 1500 },
      now() + 2000,
    ],
    ['a donation flag that is no boolean', { donation: 'yes' }],
  ])
    it(`refuses ${label} with INVALID_PARAMS before any network call`, async () => {
      const { engine, names } = await ready({
        invoice: invoiceOf(
          invoiceAt === undefined
            ? {}
            : { expirationTimestamp: BigInt(invoiceAt) }
        ),
      });
      await rejects(
        engine.onchainSendBatch({
          recipients: [{ invoice: 'rgb:a', amount: 1 }],
          ...over,
        }),
        'INVALID_PARAMS',
        'onchainSendBatch'
      );
      assert.equal(names().includes('goOnline'), false);
      assert.equal(
        names().some((n) => n === 'send' || n === 'sendBegin'),
        false
      );
    });

  it('a donation may outlast the invoice; assetId null means absent', async () => {
    const at = now() + 1500;
    const { engine, runtime } = await ready({
      invoice: invoiceOf({ expirationTimestamp: BigInt(now() + 2000) }),
    });
    await engine.onchainSendBatch({
      recipients: [{ invoice: 'rgb:a', assetId: null, amount: 1 }],
      donation: true,
      expirationTimestamp: at,
    });
    const args = sendArgsOf(runtime);
    assert.equal(args[2], true);
    assert.equal(args[5], BigInt(at));
  });

  it('moves a UDA whole per recipient (blank invoice: NonFungible)', async () => {
    const uda = { assetSchema: 'Uda', assetId: 'rgb:uda' };
    const { engine, runtime } = await ready({
      invoice: invoices({
        'rgb:u1': invoiceOf({ recipientId: 'utxob:u1', ...uda }),
        'rgb:u2': invoiceOf({ recipientId: 'utxob:u2', ...uda }),
      }),
    });
    await engine.onchainSendBatch({
      recipients: [{ invoice: 'rgb:u1' }, { invoice: 'rgb:u2', amount: 1 }],
    });
    assert.deepEqual(
      sendMapOf(runtime)['rgb:uda'].map((r) => r.assignment),
      ['NonFungible', 'NonFungible']
    );
    const two = await ready({ invoice: invoiceOf(uda) });
    await rejects(
      two.engine.onchainSendBatch({
        recipients: [{ invoice: 'rgb:u1', amount: 2 }],
      }),
      'INVALID_PARAMS',
      'onchainSendBatch'
    );
  });

  for (const [label, recipients, code, byString] of [
    ['no recipients', [], 'INVALID_PARAMS'],
    ['a recipient without an invoice', [{ amount: 1 }], 'INVALID_PARAMS'],
    [
      'an amount above u64',
      [{ invoice: 'rgb:a', amount: 2n ** 64n }],
      'INVALID_AMOUNT',
    ],
    ['a zero amount', [{ invoice: 'rgb:a', amount: 0 }], 'INVALID_AMOUNT'],
    [
      'a recipient that appears twice',
      [
        { invoice: 'rgb:a', amount: 1 },
        { invoice: 'rgb:a2', amount: 1 },
      ],
      'INVALID_PARAMS',
      {
        'rgb:a': invoiceOf({ recipientId: 'utxob:same' }),
        'rgb:a2': invoiceOf({ recipientId: 'utxob:same' }),
      },
    ],
    [
      'an asset neither the invoice nor assetId names',
      [{ invoice: 'rgb:a', amount: 1 }],
      'INVALID_PARAMS',
      { 'rgb:a': invoiceOf({ assetId: null, assetSchema: null }) },
    ],
    [
      'an assetId that differs from the invoice',
      [{ invoice: 'rgb:a', assetId: OTHER, amount: 1 }],
      'INVALID_PARAMS',
    ],
  ])
    it(`refuses ${label} with ${code} before any network call`, async () => {
      const { engine, names } = await ready({
        invoice: byString ? invoices(byString) : invoiceOf(),
      });
      await rejects(
        engine.onchainSendBatch({ recipients }),
        code,
        'onchainSendBatch'
      );
      assert.equal(names().includes('goOnline'), false);
      assert.equal(
        names().some((n) => n === 'send' || n === 'sendBegin'),
        false
      );
    });

  it('refuses skipSync: true and an invoice with no endpoint', async () => {
    const { engine, names } = await ready({
      invoice: invoiceOf({ transportEndpoints: [] }),
    });
    await rejects(
      engine.onchainSendBatch({
        recipients: [{ invoice: 'rgb:a', amount: 1 }],
        skipSync: true,
      }),
      'UNSUPPORTED_CAPABILITY',
      'onchainSendBatch'
    );
    await rejects(
      engine.onchainSendBatch({
        recipients: [{ invoice: 'rgb:a', amount: 1 }],
      }),
      'UNSUPPORTED_CAPABILITY',
      'onchainSendBatch'
    );
    assert.equal(
      names().some((n) => n === 'send' || n === 'sendBegin'),
      false
    );
  });

  it('beginEnd.onchainSendBatchBegin reserves; onchainSendEnd finishes', async () => {
    const { engine, runtime } = await ready({
      invoice: invoices({
        'rgb:a': invoiceOf({ recipientId: 'utxob:a' }),
        'rgb:b': invoiceOf({ recipientId: 'utxob:b' }),
      }),
    });
    const begun = await engine.beginEnd.onchainSendBatchBegin({
      recipients: [
        { invoice: 'rgb:a', amount: 1 },
        { invoice: 'rgb:b', amount: 2 },
      ],
    });
    assert.deepEqual(begun, { psbt: 'psbt-send', batchTransferIdx: 9 });
    const begin = runtime.calls.find((c) => c.name === 'sendBegin').args;
    assert.equal(begin[1][ASSET_ID].length, 2);
    assert.equal(begin[8], false);
    assert.equal(
      runtime.calls.some((c) => c.name === 'signPsbt'),
      false
    );
    assert.deepEqual(
      await engine.beginEnd.onchainSendEnd({ signedPsbt: 'signed-elsewhere' }),
      { txid: TXID, batchTransferIdx: 9, entropy: 7n }
    );
  });

  it('a watch-only wallet can begin a batch but not send one', async () => {
    const { engine, names } = create({
      keys: {
        accountXpubVanilla: KEYS.accountXpubVanilla,
        accountXpubColored: KEYS.accountXpubColored,
        masterFingerprint: KEYS.masterFingerprint,
      },
      params: ONLINE,
      invoice: invoiceOf(),
    });
    await engine.init();
    await rejects(
      engine.onchainSendBatch({
        recipients: [{ invoice: 'rgb:a', amount: 1 }],
      }),
      'UNSUPPORTED_CAPABILITY',
      'onchainSendBatch'
    );
    assert.equal(
      names().some((n) => n === 'send' || n === 'sendBegin'),
      false
    );
    assert.deepEqual(
      await engine.beginEnd.onchainSendBatchBegin({
        recipients: [{ invoice: 'rgb:a', amount: 1 }],
      }),
      { psbt: 'psbt-send', batchTransferIdx: 9 }
    );
  });
});

describe('RgbLibWeb unsupported input (ADR-0001)', () => {
  it('a CFA or UDA filter reaches listAssets (wasm beta.8 has both)', async () => {
    const { engine, runtime } = await ready();
    await engine.listAssets({ filterAssetSchemas: ['Cfa', 'Uda'] });
    const call = runtime.calls.findLast((c) => c.name === 'listAssets');
    assert.deepEqual(call.args[0], ['Cfa', 'Uda']);
  });

  it('an Electrum indexer on unlock rejects with UNSUPPORTED_CAPABILITY and no WASM call', async () => {
    const { engine, names } = create();
    await engine.init();
    const before = names().length;
    await rejects(
      engine.unlock({
        indexerUrl: 'ssl://electrum:50002',
        proxyEndpoint: ONLINE.proxyEndpoint,
      }),
      'UNSUPPORTED_CAPABILITY',
      'unlock'
    );
    assert.equal(names().length, before);
  });

  it('onchainSend with skipSync: true is refused before any call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(
      engine.onchainSend({ invoice: 'rgb:x', feeRate: 1, skipSync: true }),
      'UNSUPPORTED_CAPABILITY',
      'onchainSend'
    );
    assert.equal(names().length, before);
  });

  it('a watch-only wallet refuses signing operations before any call', async () => {
    const { engine, names, runtime } = create({
      keys: {
        accountXpubVanilla: KEYS.accountXpubVanilla,
        accountXpubColored: KEYS.accountXpubColored,
        masterFingerprint: KEYS.masterFingerprint,
      },
      params: ONLINE,
    });
    assert.equal(engine.capabilities.canSignTransactions, false);
    await engine.init();
    assert.equal(
      runtime.calls.find((c) => c.name === 'create').args[1].mnemonic,
      null
    );
    const before = names().length;
    await rejects(
      engine.sendBtc({ address: 'a', amount: 1, feeRate: 1 }),
      'UNSUPPORTED_CAPABILITY',
      'sendBtc'
    );
    assert.equal(names().length, before);
  });
});

describe('RgbLibWeb IFA', () => {
  it('issues IFA with BigInt amounts, no link right by default, and maps the supply', async () => {
    const { engine, runtime } = await ready();
    const asset = await engine.issueAssetIfa({
      ticker: 'IFA',
      name: 'Inflatable',
      precision: 2,
      amounts: [100],
      inflationAmounts: [50, 25],
      rejectListUrl: null,
    });
    const args = runtime.calls.find((c) => c.name === 'issueAssetIfa').args;
    assert.deepEqual(args, [
      'IFA',
      'Inflatable',
      2,
      [100n],
      [50n, 25n],
      null,
      false,
      null,
      false,
    ]);
    assert.equal(asset.initialSupply, 100n);
    assert.equal(asset.maxSupply, 175n);
    assert.equal(asset.knownCirculatingSupply, 100n);
    assert.equal(asset.rejectListUrl, undefined);
  });

  // rgb-lib-wasm beta.9: the IFA ticker is optional; rgb-lib checks a given one.
  for (const [label, ticker] of [
    ['omitted', undefined],
    ['null', null],
  ])
    it(`issues an IFA without a ticker (${label}): null to rgb-lib and in the result`, async () => {
      const { engine, runtime } = await ready({
        overrides: {
          issueAssetIfa: (t, name, precision, amounts) => ({
            assetId: ASSET_ID,
            ticker: t,
            name,
            details: null,
            precision,
            initialSupply: amounts[0],
            maxSupply: amounts[0],
            knownCirculatingSupply: amounts[0],
            timestamp: 1n,
            addedAt: 1n,
            balance: { settled: 1n, future: 1n, spendable: 1n },
            media: null,
            rejectList: null,
          }),
        },
      });
      const asset = await engine.issueAssetIfa({
        ...(ticker === undefined ? {} : { ticker }),
        name: 'No ticker',
        precision: 0,
        amounts: [1],
      });
      const args = runtime.calls.find((c) => c.name === 'issueAssetIfa').args;
      assert.equal(args[0], null);
      assert.equal(asset.ticker, null);
    });

  it('passes a lower-case Unicode IFA ticker as given (rgb-lib checks it)', async () => {
    const { engine, runtime } = await ready();
    await engine.issueAssetIfa({
      ticker: 'ünï',
      name: 'Lower',
      precision: 0,
      amounts: [1],
    });
    assert.equal(
      runtime.calls.find((c) => c.name === 'issueAssetIfa').args[0],
      'ünï'
    );
  });

  it("maps rgb-lib's InvalidTicker to INVALID_PARAMS", async () => {
    const { engine } = await ready({
      overrides: {
        issueAssetIfa: () => {
          throw rgbLibError(
            'InvalidTicker',
            'Invalid ticker: ticker has 17 characters, while at most 16 are allowed.',
            { details: 'ticker has 17 characters' }
          );
        },
      },
    });
    await rejects(
      engine.issueAssetIfa({
        ticker: 'X'.repeat(17),
        name: 'Long',
        precision: 0,
        amounts: [1],
      }),
      'INVALID_PARAMS',
      'issueAssetIfa'
    );
  });

  it('refuses a ticker that is not a string before any call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(
      engine.issueAssetIfa({
        ticker: 5,
        name: 'N',
        precision: 0,
        amounts: [1],
      }),
      'INVALID_PARAMS',
      'issueAssetIfa'
    );
    assert.equal(names().length, before);
  });

  it('passes the link params to rgb-lib (C3)', async () => {
    const { engine, runtime } = await ready();
    await engine.issueAssetIfa({
      ticker: 'IFA',
      name: 'Linked',
      precision: 0,
      amounts: [1],
      inflationAmounts: [],
      rejectListUrl: null,
      linkRight: true,
      linkedFromContract: 'rgb:from',
      skipContractChecks: true,
    });
    const args = runtime.calls.find((c) => c.name === 'issueAssetIfa').args;
    assert.deepEqual(args.slice(6), [true, 'rgb:from', true]);
  });

  for (const [label, over] of [
    ['a linkRight that is no boolean', { linkRight: 'yes' }],
    ['an empty linkedFromContract', { linkedFromContract: '' }],
    ['a skipContractChecks that is no boolean', { skipContractChecks: 1 }],
  ])
    it(`refuses ${label} before any call`, async () => {
      const { engine, names } = await ready();
      const before = names().length;
      await rejects(
        engine.issueAssetIfa({
          ticker: 'IFA',
          name: 'N',
          precision: 0,
          amounts: [1],
          inflationAmounts: [],
          rejectListUrl: null,
          ...over,
        }),
        'INVALID_PARAMS',
        'issueAssetIfa'
      );
      assert.equal(names().length, before);
    });

  it('checks the max supply (amounts plus inflation) against u64::MAX', async () => {
    const max = 2n ** 64n - 1n;
    const { engine, runtime, names } = await ready();
    const asset = await engine.issueAssetIfa({
      ticker: 'IFA',
      name: 'Max',
      precision: 0,
      amounts: [2n ** 53n + 1n],
      inflationAmounts: [(max - 2n ** 53n - 1n).toString()],
      rejectListUrl: null,
    });
    assert.equal(asset.initialSupply, 2n ** 53n + 1n);
    assert.equal(asset.maxSupply, max);
    assert.ok(names().includes('issueAssetIfa'));
    const before = runtime.calls.length;
    await rejects(
      engine.issueAssetIfa({
        ticker: 'IFA',
        name: 'Over',
        precision: 0,
        amounts: [max],
        inflationAmounts: [1],
        rejectListUrl: null,
      }),
      'INVALID_AMOUNT',
      'issueAssetIfa'
    );
    assert.equal(runtime.calls.length, before);
  });

  it("inflate is rgb-lib-wasm's one-step call, with BigInt amounts", async () => {
    const { engine, runtime, names } = await ready();
    const result = await engine.inflate({
      assetId: ASSET_ID,
      inflationAmounts: [5, 6],
      feeRate: 3,
      minConfirmations: 2,
    });
    assert.deepEqual(result, { txid: TXID, batchTransferIdx: 2, entropy: 1n });
    const call = runtime.calls.find((c) => c.name === 'inflate').args;
    // online, assetId, inflationAmounts, feeRate, minConfirmations, signal
    assert.equal(call.length, 6);
    assert.deepEqual(call.slice(1, 5), [ASSET_ID, [5n, 6n], 3n, 2]);
    assert.equal(names().at(-1), 'inflate');
  });
});

describe('RgbLibWeb getReceivedMint', () => {
  const mint = {
    opid: 'a'.repeat(64),
    lockId: 'b'.repeat(64),
    amount: 2n ** 64n - 1n,
    beforeBlock: 2n ** 53n + 1n,
    evmChainId: 42161n,
    bridgeContract: `0x${'c'.repeat(40)}`,
  };

  it('refreshes pending incoming transfers only, then returns undefined for no mint', async () => {
    const { engine, runtime } = await ready();
    assert.equal(
      await engine.getReceivedMint('bcrt:utxob:rid', { refreshIncoming: true }),
      undefined
    );
    const refresh = runtime.calls.find((c) => c.name === 'refresh').args;
    assert.equal(refresh[1], null);
    assert.deepEqual(
      refresh[2],
      [
        'WaitingCounterparty',
        'WaitingSafeHeight',
        'WaitingBroadcast',
        'WaitingConfirmations',
      ].map((status) => ({ status, incoming: true }))
    );
    assert.equal(refresh[3], false);
    const order = runtime.calls.map((c) => c.name);
    assert.ok(
      order.lastIndexOf('refresh') < order.lastIndexOf('getReceivedMint')
    );
  });

  const receiveOn = (batchTransferIdx) => ({
    listTransfers: () => [
      {
        idx: 7,
        batchTransferIdx,
        createdAt: 1700000000n,
        updatedAt: 1700000001n,
        status: 'WaitingCounterparty',
        requestedAssignment: { Fungible: 10n },
        receiveAmountPolicy: null,
        assignments: [],
        kind: 'ReceiveWitness',
        txid: null,
        recipientId: 'bcrt:utxob:rid',
        receiveUtxo: null,
        changeUtxos: [],
        expirationTimestamp: 1700003600n,
        transportEndpoints: [],
        senderTransportEndpoint: null,
        invoiceString: 'rgb:invoice',
        psbt: null,
        burnReason: null,
      },
    ],
  });

  /** The inspection of a consignment of `assetId` whose terminal transition is `opid`. */
  const inspection = (opid, assetId = 'rgb:minted') => ({
    assetId,
    witnesses: [
      {
        operations: [
          { assetId, transitions: [{ opid }, { opid: 'f'.repeat(64) }] },
        ],
      },
    ],
  });

  it('is offline by default, maps the amount to a bigint and the EVM values to exact decimal strings, and adds the asset of the checked consignment', async () => {
    const { engine, names, runtime } = await ready({
      overrides: {
        ...receiveOn(1),
        getReceivedMint: () => [mint],
        inspectConsignment: () => inspection(mint.opid),
      },
    });
    assert.deepEqual(await engine.getReceivedMint('bcrt:utxob:rid'), {
      ...mint,
      amount: 18446744073709551615n,
      beforeBlock: '9007199254740993',
      evmChainId: '42161',
      assetId: 'rgb:minted',
    });
    assert.equal(names().includes('goOnline'), false);
    assert.equal(names().includes('refresh'), false);
    assert.deepEqual(
      runtime.calls.find((c) => c.name === 'getConsignment').args,
      [7]
    );
    const [bytes, filter] = runtime.calls.find(
      (c) => c.name === 'inspectConsignment'
    ).args;
    assert.deepEqual([...bytes], [1, 2, 3, 250]);
    assert.equal(filter, 'Terminals');
  });

  it('is CONSIGNMENT_NOT_FOUND when the consignment does not carry the mint', async () => {
    const { engine } = await ready({
      overrides: {
        ...receiveOn(1),
        getReceivedMint: () => [mint],
        inspectConsignment: () => inspection('e'.repeat(64)),
      },
    });
    await rejects(
      engine.getReceivedMint('bcrt:utxob:rid'),
      'CONSIGNMENT_NOT_FOUND',
      'getReceivedMint'
    );
  });

  it('is CONSIGNMENT_NOT_FOUND when the mint is on an operation of another asset', async () => {
    const { engine } = await ready({
      overrides: {
        ...receiveOn(1),
        getReceivedMint: () => [mint],
        inspectConsignment: () => ({
          ...inspection(mint.opid),
          witnesses: [
            {
              operations: [
                { assetId: 'rgb:other', transitions: [{ opid: mint.opid }] },
              ],
            },
          ],
        }),
      },
    });
    await rejects(
      engine.getReceivedMint('bcrt:utxob:rid'),
      'CONSIGNMENT_NOT_FOUND',
      'getReceivedMint'
    );
  });

  it('is CONSIGNMENT_NOT_FOUND when the receive has no consignment', async () => {
    const { engine, names } = await ready({
      overrides: {
        ...receiveOn(1),
        getReceivedMint: () => [mint],
        getConsignment: () => null,
      },
    });
    await rejects(
      engine.getReceivedMint('bcrt:utxob:rid'),
      'CONSIGNMENT_NOT_FOUND',
      'getReceivedMint'
    );
    assert.equal(names().includes('inspectConsignment'), false);
  });

  it('rejects an invalid inspection as INVALID_NATIVE_RESPONSE', async () => {
    const { engine } = await ready({
      overrides: {
        ...receiveOn(1),
        getReceivedMint: () => [mint],
        inspectConsignment: () => ({ assetId: 'rgb:minted' }),
      },
    });
    await rejects(
      engine.getReceivedMint('bcrt:utxob:rid'),
      'INVALID_NATIVE_RESPONSE',
      'getReceivedMint'
    );
  });

  it("rejects when the refresh reports a failure for this receive's batch", async () => {
    // The fake refresh reports a failure for batch 2 only.
    const { engine, names } = await ready({ overrides: receiveOn(2) });
    await rejects(
      engine.getReceivedMint('bcrt:utxob:rid', { refreshIncoming: true }),
      'NATIVE_ERROR',
      'getReceivedMint'
    );
    assert.equal(names().includes('getReceivedMint'), false);
  });

  it('ignores refresh failures of other transfers', async () => {
    const { engine } = await ready({ overrides: receiveOn(1) });
    assert.equal(
      await engine.getReceivedMint('bcrt:utxob:rid', { refreshIncoming: true }),
      undefined
    );
  });

  it('rejects an empty recipient ID before any runtime call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(
      engine.getReceivedMint(''),
      'INVALID_PARAMS',
      'getReceivedMint'
    );
    assert.equal(names().length, before);
  });
});

describe('RgbLibWeb burn', () => {
  const REASON = 'ab'.repeat(32);
  const params = (over = {}) => ({
    assetId: ASSET_ID,
    amount: '18446744073709551615',
    burnRecipient: REASON,
    feeRate: 3,
    minConfirmations: 2,
    ...over,
  });

  it("is rgb-lib-wasm's one-step burn, with an exact BigInt amount", async () => {
    const { engine, runtime, names } = await ready();
    const result = await engine.burn(params());
    assert.deepEqual(result, { txid: TXID, batchTransferIdx: 4, entropy: 5n });
    const call = runtime.calls.find((c) => c.name === 'burn').args;
    // online, assetId, amount, burnReason, feeRate, minConfirmations, signal
    assert.equal(call.length, 7);
    assert.deepEqual(call.slice(1, 6), [
      ASSET_ID,
      18446744073709551615n,
      REASON,
      3n,
      2,
    ]);
    assert.equal(names().at(-1), 'burn');
  });

  it('passes no burn reason when burnRecipient is absent', async () => {
    const { engine, runtime } = await ready();
    await engine.burn(params({ burnRecipient: undefined }));
    const call = runtime.calls.find((c) => c.name === 'burn').args;
    assert.equal(call[3], null);
  });

  for (const [label, amount] of [
    ['a number', 5],
    ['a bigint', 5n],
  ])
    it(`takes ${label} amount (AmountInput)`, async () => {
      const { engine, runtime } = await ready();
      await engine.burn(params({ amount }));
      assert.equal(runtime.calls.find((c) => c.name === 'burn').args[2], 5n);
    });

  for (const [label, over, code] of [
    ['a zero amount', { amount: '0' }, 'INVALID_AMOUNT'],
    ['an unsafe number amount', { amount: 2 ** 53 }, 'INVALID_AMOUNT'],
    [
      'an amount above u64',
      { amount: '18446744073709551616' },
      'INVALID_AMOUNT',
    ],
    ['a short burnRecipient', { burnRecipient: 'ab' }, 'INVALID_PARAMS'],
    ['a zero feeRate', { feeRate: 0 }, 'INVALID_PARAMS'],
    ['minConfirmations 0', { minConfirmations: 0 }, 'INVALID_PARAMS'],
  ]) {
    it(`rejects ${label} before any runtime call`, async () => {
      const { engine, names } = await ready();
      const before = names().length;
      await rejects(engine.burn(params(over)), code);
      assert.equal(names().length, before);
    });
  }

  it('reports burn and consignment while open', async () => {
    const { engine } = await ready();
    assert.deepEqual(await engine.getBfaCapabilities(), {
      burn: true,
      consignment: true,
      bfa: true,
    });
    await engine.destroy();
    assert.deepEqual(await engine.getBfaCapabilities(), {
      burn: false,
      consignment: false,
      bfa: false,
    });
  });

  it('a watch-only wallet cannot burn', async () => {
    const { engine, names } = create({
      keys: {
        accountXpubVanilla: KEYS.accountXpubVanilla,
        accountXpubColored: KEYS.accountXpubColored,
        masterFingerprint: KEYS.masterFingerprint,
      },
      params: ONLINE,
    });
    await engine.init();
    assert.equal((await engine.getBfaCapabilities()).burn, false);
    const before = names().length;
    await rejects(engine.burn(params()), 'UNSUPPORTED_CAPABILITY', 'burn');
    assert.equal(names().length, before);
  });
});

describe('RgbLibWeb persistence (sync mutations save in the background)', () => {
  /** flush() resolves only when the test commits it, or rejects on failure. */
  function delayedFlush() {
    const pending = [];
    return {
      pending,
      flush: () =>
        new Promise((resolve, reject) => pending.push({ resolve, reject })),
    };
  }

  for (const [name, call] of [
    ['getAddress', (e) => e.getAddress()],
    [
      'issueAssetNia',
      (e) =>
        e.issueAssetNia({ ticker: 'T', name: 'N', precision: 0, amounts: [1] }),
    ],
    [
      'issueAssetIfa',
      (e) =>
        e.issueAssetIfa({
          ticker: 'T',
          name: 'N',
          precision: 0,
          amounts: [1],
          inflationAmounts: [],
          rejectListUrl: null,
        }),
    ],
  ]) {
    it(`${name} resolves only after the IndexedDB commit`, async () => {
      const save = delayedFlush();
      const { engine } = await ready({ overrides: { flush: save.flush } });
      let settled = false;
      const result = call(engine).then((v) => ((settled = true), v));
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(settled, false);
      assert.equal(save.pending.length, 1);
      save.pending[0].resolve();
      await result;
      assert.equal(settled, true);
    });

    it(`${name} rejects when the save fails`, async () => {
      const { engine } = await ready({
        overrides: {
          flush: async () => {
            throw 'Persistence error: quota exceeded';
          },
        },
      });
      await rejects(call(engine), 'NATIVE_ERROR', name);
    });
  }
});

describe('RgbLibWeb pending vanilla transactions', () => {
  const ID = 'ab'.repeat(32);
  const OTHER = 'cd'.repeat(32);

  /** A wallet with pending operations whose saves can fail. */
  function pendingWallet(...txids) {
    const state = { pending: new Set(txids), failSave: false };
    state.overrides = {
      listPendingVanillaTxs: () =>
        [...state.pending].map((txid) => ({ txid, type: 'SendBtc' })),
      abortPendingVanillaTx: (txid) => {
        if (!state.pending.delete(txid))
          throw 'Pending vanilla TX cannot be aborted';
      },
      flush: async () => {
        if (state.failSave) throw 'Persistence error: quota exceeded';
      },
    };
    return state;
  }

  it('lists every type', async () => {
    const all = ['CreateUtxos', 'Drain', 'SendBtc'].map((type) => ({
      txid: ID,
      type,
    }));
    const { engine } = await ready({
      overrides: { listPendingVanillaTxs: () => all },
    });
    assert.deepEqual(await engine.beginEnd.listPendingVanillaTxs(), all);
  });

  it('rejects malformed results', async () => {
    for (const value of [null, [{ txid: ID, type: 'Other' }], [{ txid: 1 }]]) {
      const { engine } = await ready({
        overrides: { listPendingVanillaTxs: () => value },
      });
      await rejects(
        engine.beginEnd.listPendingVanillaTxs(),
        'INVALID_NATIVE_RESPONSE',
        'listPendingVanillaTxs'
      );
    }
  });

  it('aborts only the given transaction, then saves', async () => {
    const wallet = pendingWallet(ID, OTHER);
    const { engine, names } = await ready({ overrides: wallet.overrides });
    assert.equal(
      await engine.beginEnd.abortPendingVanillaTx(ID.toUpperCase()),
      undefined
    );
    assert.deepEqual(names().slice(-2), ['abortPendingVanillaTx', 'flush']);
    assert.deepEqual([...wallet.pending], [OTHER]);
  });

  it('refuses a bad txid before the runtime, and reports one not pending', async () => {
    const wallet = pendingWallet();
    const { engine, names } = await ready({ overrides: wallet.overrides });
    const before = names().length;
    for (const txid of [undefined, null, 1, '', 'ab', `${ID}0`])
      await rejects(
        engine.beginEnd.abortPendingVanillaTx(txid),
        'INVALID_PARAMS',
        'abortPendingVanillaTx'
      );
    assert.equal(names().length, before);
    // A missing txid must not turn into a successful flush-only retry.
    for (let attempt = 0; attempt < 2; attempt++) {
      await rejects(
        engine.beginEnd.abortPendingVanillaTx(ID),
        'NATIVE_ERROR',
        'abortPendingVanillaTx'
      );
    }
  });

  it('after a failed save, a retry only saves, and works once', async () => {
    const wallet = pendingWallet(ID);
    const { engine, names } = await ready({ overrides: wallet.overrides });
    const abort = () => engine.beginEnd.abortPendingVanillaTx(ID);
    const aborts = () =>
      names().filter((n) => n === 'abortPendingVanillaTx').length;
    wallet.failSave = true;
    await rejects(abort(), 'NATIVE_ERROR', 'abortPendingVanillaTx');
    await rejects(abort(), 'NATIVE_ERROR', 'abortPendingVanillaTx');
    wallet.failSave = false;
    await abort();
    assert.equal(aborts(), 1);
    // Saved: the next call is an ordinary abort of nothing.
    await rejects(abort(), 'NATIVE_ERROR', 'abortPendingVanillaTx');
    assert.equal(aborts(), 2);
  });

  it('after a failed save, a new begin of the same transaction is aborted', async () => {
    const wallet = pendingWallet(ID);
    const { engine } = await ready({ overrides: wallet.overrides });
    wallet.failSave = true;
    await rejects(
      engine.beginEnd.abortPendingVanillaTx(ID),
      'NATIVE_ERROR',
      'abortPendingVanillaTx'
    );
    wallet.failSave = false;
    wallet.pending.add(ID);
    await engine.beginEnd.abortPendingVanillaTx(ID);
    assert.equal(wallet.pending.size, 0);
  });

  it('works offline on a watch-only wallet', async () => {
    const wallet = pendingWallet(ID);
    const { engine, names } = create({
      keys: {
        accountXpubVanilla: KEYS.accountXpubVanilla,
        accountXpubColored: KEYS.accountXpubColored,
        masterFingerprint: KEYS.masterFingerprint,
      },
      overrides: wallet.overrides,
    });
    await engine.init();
    assert.equal(engine.capabilities.canSignTransactions, false);
    assert.equal((await engine.beginEnd.listPendingVanillaTxs()).length, 1);
    await engine.beginEnd.abortPendingVanillaTx(ID);
    assert.ok(!names().includes('goOnline'));
  });
});

describe('RgbLibWeb concurrent destroy', () => {
  it('every caller gets an engine error; no free on failure; retry works', async () => {
    let fail = true;
    const { engine, names } = await ready({
      overrides: {
        flush: async () => {
          if (fail) throw 'IndexedDB write failed';
        },
      },
    });
    const first = engine.destroy();
    const second = engine.destroy();
    await rejects(first, 'NATIVE_ERROR', 'destroy');
    await rejects(second, 'NATIVE_ERROR', 'destroy');
    assert.ok(!names().includes('free'));
    assert.equal(engine.isDisposed(), false);
    fail = false;
    await engine.destroy();
    assert.equal(engine.isDisposed(), true);
    assert.equal(names().filter((n) => n === 'free').length, 1);
  });
});

describe('RgbLibWeb validation inside the queue', () => {
  for (const filterAssetSchemas of [['bogus'], 'Nia']) {
    it(`listAssets(${JSON.stringify(filterAssetSchemas)}) is INVALID_PARAMS with no WASM call`, async () => {
      const { engine, names } = await ready();
      const before = names().length;
      await rejects(
        engine.listAssets({ filterAssetSchemas }),
        'INVALID_PARAMS',
        'listAssets'
      );
      assert.equal(names().length, before);
    });
  }
});

describe('rgb-lib shapes of core 1.0.0-beta.14', () => {
  it('a blind receive has publicKey and no address; a witness one has its address', async () => {
    const { engine } = await ready();
    const blind = await engine.blindReceive({ assetId: ASSET_ID, amount: 1 });
    assert.equal(blind.publicKey, 'pk');
    assert.ok(!('address' in blind));
    const witness = await engine.witnessReceive({ amount: 1n });
    assert.equal(witness.publicKey, 'pk');
    assert.equal(witness.address, 'bcrt1qwitness');
    assert.equal(typeof witness.expirationTimestamp, 'number');
  });

  it('rejects a receive without an expiration as INVALID_NATIVE_RESPONSE', async () => {
    const { engine } = await ready({
      overrides: {
        blindReceive: async () => ({
          invoice: 'rgb:invoice',
          recipientId: 'utxob:fake',
          expirationTimestamp: null,
          batchTransferIdx: 4,
          publicKey: 'pk',
          address: null,
        }),
      },
    });
    await rejects(
      engine.blindReceive({ assetId: ASSET_ID, amount: 1 }),
      'INVALID_NATIVE_RESPONSE',
      'blindReceive'
    );
  });

  const unspentWith = (assignment) => ({
    listUnspents: async () => [
      {
        utxo: {
          outpoint: { txid: TXID, vout: 0 },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [{ assetId: ASSET_ID, assignment, settled: true }],
        pendingBlinded: 0,
      },
    ],
  });

  for (const type of ['LinkRight', 'MintRight']) {
    it(`lists a ${type} allocation with its type`, async () => {
      const { engine } = await ready({ overrides: unspentWith(type) });
      const [unspent] = await engine.listUnspents();
      assert.deepEqual(unspent.rgbAllocations[0].assignment, { type });
    });
  }

  it('rejects an assignment rgb-lib does not have (ReplaceRight)', async () => {
    const { engine } = await ready({ overrides: unspentWith('ReplaceRight') });
    await rejects(
      engine.listUnspents(),
      'INVALID_NATIVE_RESPONSE',
      'listUnspents'
    );
  });

  it('gives a BFA its media digest and known circulating supply', async () => {
    const media = {
      filePath: '/m',
      digest: 'ab'.repeat(32),
      mime: 'image/png',
    };
    const bfa = {
      assetId: 'rgb:bfa',
      ticker: null,
      name: 'BFA',
      details: null,
      precision: 0,
      knownCirculatingSupply: 5n,
      timestamp: 1700000000n,
      addedAt: 1700000001n,
      balance: { settled: 0n, future: 0n, spendable: 0n },
      media,
      rejectList: null,
      bridgeLocation: null,
    };
    const lists = (asset) => ({
      listAssets: () => ({ bfa: [asset] }),
    });
    const { engine } = await ready({ overrides: lists(bfa) });
    const [listed] = (await engine.listAssets()).bfa;
    assert.deepEqual(listed.media, media);
    assert.equal(listed.knownCirculatingSupply, 5n);

    const { knownCirculatingSupply: _, ...missing } = bfa;
    const without = await ready({ overrides: lists(missing) });
    await rejects(
      without.engine.listAssets(),
      'INVALID_NATIVE_RESPONSE',
      'listAssets'
    );
  });
});
