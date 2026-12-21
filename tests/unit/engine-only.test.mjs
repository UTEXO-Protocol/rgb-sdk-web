// RgbLibWeb methods and options only this engine has: rgb-lib-wasm beta.8
// features that React Native and WDK do not expose (src/engine-only.ts).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import {
  ASSET_ID,
  KEYS,
  TXID,
  createFakeRuntime,
  rgbLibError,
} from '../fake-rgb-lib-wasm.mjs';
import * as sendBeginFixtures from '../fixtures/rgb-lib-wasm-1.0.0-beta.9/sendBegin.mjs';

const ONLINE = {
  indexerUrl: 'http://127.0.0.1:3002',
  proxyEndpoint: 'rpc://127.0.0.1:3000/json-rpc',
};
const NOW = 1_800_000_000;

function create({ params = {}, keys = KEYS.mnemonic, ...fake } = {}) {
  const runtime = createFakeRuntime(fake);
  const engine = new RgbLibWeb({
    network: 'regtest',
    vssUrl: null,
    ...ONLINE,
    ...params,
    keys,
    runtime,
  });
  const names = () => runtime.calls.map((c) => c.name);
  const args = (name) => runtime.calls.find((c) => c.name === name)?.args;
  return { engine, runtime, names, args };
}

async function ready(options) {
  const env = create(options);
  await env.engine.init();
  return env;
}

async function rejects(promise, code, pattern) {
  await assert.rejects(promise, (error) => {
    assert.ok(isEngineError(error, code), `${error?.code}: ${error?.message}`);
    if (pattern) assert.match(error.message, pattern);
    return true;
  });
}

/** A runtime without `name`, as a custom runtime may be. */
const without = (name) => ({ overrides: { [name]: undefined } });

const oobInvoice = {
  recipientId: 'utxob:recipient',
  assetSchema: 'Nia',
  assetId: ASSET_ID,
  assignment: 'Any',
  assignmentName: null,
  network: 'Regtest',
  expirationTimestamp: BigInt(NOW + 7200),
  transportEndpoints: [],
  publicKey: 'pk',
  encryption: 'Required',
  unknownQueryParams: {},
};

describe('out of band', () => {
  it('an outOfBand receive passes no endpoint and needs no connection', async () => {
    for (const method of ['blindReceive', 'witnessReceive']) {
      const { engine, args, names } = await ready();
      await engine[method]({ assetId: ASSET_ID, amount: 5, outOfBand: true });
      assert.equal(args(method)[0], null, method);
      assert.deepEqual(args(method)[5], [], method);
      assert.ok(!names().includes('goOnline'), method);
    }
  });

  for (const [params, pattern] of [
    [{ quota: 2 }, /quota must be 1/],
    [{ address: 'bcrt1pfirst' }, /not with outOfBand/],
    [{ outOfBand: 'yes' }, /outOfBand must be a boolean/],
  ])
    it(`an outOfBand receive refuses ${JSON.stringify(params)}`, async () => {
      const { engine, names } = await ready();
      const before = names().length;
      await rejects(
        engine.witnessReceive({
          assetId: ASSET_ID,
          outOfBand: true,
          ...params,
        }),
        'INVALID_PARAMS',
        pattern
      );
      assert.deepEqual(names().slice(before), []);
    });

  it('onchainSend pays an invoice with no endpoint with outOfBand: true', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW * 1000 });
    const { engine, args } = await ready({ invoice: oobInvoice });
    await engine.onchainSend({ invoice: 'rgb:x', amount: 10, outOfBand: true });
    assert.deepEqual(args('send')[1][ASSET_ID][0].transportEndpoints, []);
  });

  it('outOfBand: true with an invoice that has an endpoint is INVALID_PARAMS', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW * 1000 });
    const { engine, names } = await ready({
      invoice: { ...oobInvoice, transportEndpoints: ['rpc://proxy'] },
    });
    await rejects(
      engine.beginEnd.onchainSendBegin({
        invoice: 'rgb:x',
        amount: 10,
        outOfBand: true,
      }),
      'INVALID_PARAMS',
      /has a transport endpoint/
    );
    assert.ok(!names().includes('sendBegin'));
  });

  it('without outOfBand the refusal names the option', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: NOW * 1000 });
    const { engine } = await ready({ invoice: oobInvoice });
    await rejects(
      engine.onchainSend({ invoice: 'rgb:x', amount: 10 }),
      'UNSUPPORTED_CAPABILITY',
      /pass outOfBand: true to RgbLibWeb/
    );
  });

  it('provideOutOfBandAck returns the operation, or undefined while waiting', async () => {
    const { engine, args } = await ready();
    assert.deepEqual(await engine.provideOutOfBandAck('utxob:recipient'), {
      txid: TXID,
      batchTransferIdx: 9,
      entropy: 7n,
    });
    assert.equal(args('provideOutOfBandAck')[1], 'utxob:recipient');
    const waiting = await ready({
      overrides: { provideOutOfBandAck: async () => null },
    });
    assert.equal(
      await waiting.engine.provideOutOfBandAck('utxob:recipient'),
      undefined
    );
  });

  it('provideOutOfBandAck refuses an empty recipient ID before any call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(engine.provideOutOfBandAck(''), 'INVALID_PARAMS');
    assert.deepEqual(names().slice(before), []);
  });

  it('provideOutOfBandConsignment takes bytes or base64 and media, copied', async () => {
    const { engine, args } = await ready();
    const bytes = new Uint8Array([1, 2, 3]);
    const media = new Uint8Array([9]);
    const result = await engine.provideOutOfBandConsignment(bytes, {
      media: [media],
    });
    bytes[0] = 7;
    media[0] = 7;
    const [, sent, sentMedia] = args('provideOutOfBandConsignment');
    assert.deepEqual([...sent], [1, 2, 3]);
    assert.deepEqual(
      sentMedia.map((m) => [...m]),
      [[9]]
    );
    assert.equal(result.transfers[5].updatedStatus, 'WaitingConfirmations');
    await engine.provideOutOfBandConsignment('AQID');
  });

  it('provideOutOfBandConsignment refuses bad input before any call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(engine.provideOutOfBandConsignment(''), 'INVALID_PARAMS');
    await rejects(
      engine.provideOutOfBandConsignment('AQID', { media: ['x'] }),
      'INVALID_PARAMS'
    );
    assert.deepEqual(names().slice(before), []);
  });

  it('a runtime without the method is UNSUPPORTED_CAPABILITY', async () => {
    const { engine } = await ready(without('provideOutOfBandAck'));
    await rejects(
      engine.provideOutOfBandAck('utxob:recipient'),
      'UNSUPPORTED_CAPABILITY',
      /no Wallet.provideOutOfBandAck/
    );
  });
});

describe('UDA, CFA and BFA issuance', () => {
  it('issueAssetUdaFromBytes passes bytes and maps the token', async () => {
    const { engine, args } = await ready();
    const media = new Uint8Array([1, 2]);
    const asset = await engine.issueAssetUdaFromBytes({
      ticker: 'UNQ',
      name: 'Unique',
      precision: 0,
      media,
      attachments: [new Uint8Array([3]), new Uint8Array([4])],
    });
    const [ticker, name, details, precision, sentMedia, attachments] =
      args('issueAssetUda');
    assert.deepEqual(
      [ticker, name, details, precision],
      ['UNQ', 'Unique', null, 0]
    );
    assert.deepEqual([...sentMedia], [1, 2]);
    assert.deepEqual(
      attachments.map((a) => [...a]),
      [[3], [4]]
    );
    assert.equal(asset.ticker, 'UNQ');
    assert.deepEqual(asset.balance, { settled: 1n, future: 1n, spendable: 1n });
    assert.deepEqual(
      asset.token.attachments.map((a) => a.key),
      [0, 1]
    );
  });

  it('issueAssetUdaFromBytes refuses more than 20 attachments', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(
      engine.issueAssetUdaFromBytes({
        ticker: 'UNQ',
        name: 'Unique',
        precision: 0,
        attachments: Array.from({ length: 21 }, () => new Uint8Array([1])),
      }),
      'INVALID_PARAMS',
      /at most 20/
    );
    assert.deepEqual(names().slice(before), []);
  });

  it('issueAssetCfaFromBytes sums the amounts as u64', async () => {
    const { engine, args } = await ready();
    const asset = await engine.issueAssetCfaFromBytes({
      name: 'Collectible',
      details: 'art',
      precision: 2,
      amounts: [5, '6'],
    });
    const [name, details, precision, amounts, media] = args('issueAssetCfa');
    assert.deepEqual(
      [name, details, precision, amounts, media],
      ['Collectible', 'art', 2, [5n, 6n], null]
    );
    assert.equal(asset.issuedSupply, 11n);
    assert.equal('ticker' in asset, false);
  });

  it('issueAssetCfaFromBytes refuses an empty amounts list', async () => {
    const { engine } = await ready();
    await rejects(
      engine.issueAssetCfaFromBytes({ name: 'C', precision: 0, amounts: [] }),
      'INVALID_PARAMS'
    );
  });

  it('issueAssetBfa passes the bridge contract and defaults', async () => {
    const { engine, args } = await ready();
    const contract = `0x${'e'.repeat(40)}`;
    const asset = await engine.issueAssetBfa({
      ticker: 'BFA',
      name: 'Bridged',
      precision: 6,
      mintRights: 2,
      chainId: '42161',
      contractAddress: contract,
    });
    assert.deepEqual(args('issueAssetBfa'), [
      'BFA',
      'Bridged',
      6,
      2,
      42161n,
      contract,
      null,
      false,
      null,
      false,
    ]);
    assert.equal(asset.knownCirculatingSupply, 0n);
  });

  it('issueAssetBfa without a ticker passes and returns null (beta.9)', async () => {
    const { engine, args } = await ready();
    const asset = await engine.issueAssetBfa({
      name: 'Bridged',
      precision: 6,
      mintRights: 1,
      chainId: 1,
      contractAddress: `0x${'e'.repeat(40)}`,
    });
    assert.equal(args('issueAssetBfa')[0], null);
    assert.equal(asset.ticker, null);
  });

  it('issueAssetBfa refuses mintRights outside 1..255', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    for (const mintRights of [0, 256, 1.5]) {
      await assert.rejects(
        engine.issueAssetBfa({
          ticker: 'BFA',
          name: 'B',
          precision: 0,
          mintRights,
          chainId: 1,
          contractAddress: '0x1',
        }),
        (e) => isEngineError(e) && /mintRights/.test(e.message)
      );
    }
    assert.deepEqual(names().slice(before), []);
  });

  it('issueAssetBfa on mainnet needs allowRecklessSchemas', async () => {
    const { engine, names } = await ready({
      params: {
        network: 'mainnet',
        indexerUrl: 'https://esplora.example/api',
        proxyEndpoint: 'rpcs://proxy.example/json-rpc',
      },
    });
    const before = names().length;
    await rejects(
      engine.issueAssetBfa({
        ticker: 'BFA',
        name: 'B',
        precision: 0,
        mintRights: 1,
        chainId: 1,
        contractAddress: '0x1',
      }),
      'UNSUPPORTED_CAPABILITY',
      /allowRecklessSchemas/
    );
    assert.deepEqual(names().slice(before), []);
  });

  it('a runtime without issueAssetUda is UNSUPPORTED_CAPABILITY', async () => {
    const { engine } = await ready(without('issueAssetUda'));
    await rejects(
      engine.issueAssetUdaFromBytes({ ticker: 'U', name: 'U', precision: 0 }),
      'UNSUPPORTED_CAPABILITY',
      /no Wallet.issueAssetUda/
    );
  });
});

/** A PSBT rgb-lib-wasm built on the stand, for the begin results' txid. */
const STAND_PSBT = (() => {
  const found = [];
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object')
      for (const [key, item] of Object.entries(value)) {
        if (key === 'psbt' && typeof item === 'string') found.push(item);
        else walk(item);
      }
  };
  walk({ ...sendBeginFixtures });
  return found[0];
})();

describe('contracts', () => {
  it('exportContract returns owned copies of the bytes', async () => {
    const { engine, args } = await ready();
    const exported = await engine.exportContract(ASSET_ID);
    assert.deepEqual(args('exportContract'), [ASSET_ID]);
    assert.deepEqual([...exported.contract], [1, 2, 3]);
    assert.deepEqual(
      exported.media.map((m) => [...m]),
      [[9]]
    );
  });

  it('importContract takes bytes or base64 and media', async () => {
    const { engine, args } = await ready();
    const contract = new Uint8Array([1, 2, 3]);
    await engine.importContract(contract, { media: [new Uint8Array([9])] });
    contract[0] = 7;
    const [sent, media] = args('importContract');
    assert.deepEqual([...sent], [1, 2, 3]);
    assert.deepEqual(
      media.map((m) => [...m]),
      [[9]]
    );
    await engine.importContract('AQID');
  });

  it('refuses bad input before any call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    await rejects(engine.exportContract(''), 'INVALID_PARAMS');
    await rejects(engine.importContract(''), 'INVALID_PARAMS');
    await rejects(
      engine.importContract('AQID', { media: 'x' }),
      'INVALID_PARAMS'
    );
    assert.deepEqual(names().slice(before), []);
  });
});

describe('inspectPsbt and getDescriptors', () => {
  it('inspectPsbt maps satoshi amounts to numbers', async () => {
    const { engine, args } = await ready();
    const inspected = await engine.inspectPsbt('cHNidP8=');
    assert.deepEqual(args('inspectPsbt'), ['cHNidP8=']);
    assert.equal(inspected.feeSat, 200);
    assert.equal(inspected.inputs[0].amountSat, 2000);
    assert.equal(inspected.outputs[0].address, 'bcrt1qfake');
  });

  it('inspectPsbt gives feeSat null when the outputs exceed the inputs (beta.9)', async () => {
    const { engine } = await ready({
      overrides: {
        inspectPsbt: () => ({
          txid: TXID,
          inputs: [],
          outputs: [],
          totalInputSat: 1n,
          totalOutputSat: 2n,
          feeSat: null,
          signatureCount: 0,
          sizeVbytes: 10n,
        }),
      },
    });
    assert.equal((await engine.inspectPsbt('cHNidP8=')).feeSat, null);
  });

  it('inspectPsbt refuses an empty PSBT', async () => {
    const { engine } = await ready();
    await rejects(engine.inspectPsbt(''), 'INVALID_PARAMS');
  });

  it('getDescriptors returns both descriptors', async () => {
    const { engine } = await ready();
    assert.deepEqual(await engine.getDescriptors(), {
      colored: 'tr(colored)',
      vanilla: 'tr(vanilla)',
    });
  });
});

describe('drainTo (core WalletMaintenanceApi, C1)', () => {
  const DRAIN = { address: 'bcrt1qdest', feeRate: 2, destroyAssets: true };
  const WATCH_ONLY = {
    accountXpubVanilla: KEYS.accountXpubVanilla,
    accountXpubColored: KEYS.accountXpubColored,
    masterFingerprint: KEYS.masterFingerprint,
  };

  it('needs destroyAssets: true before any call', async () => {
    const { engine, names } = await ready();
    const before = names().length;
    for (const destroyAssets of [undefined, false, 'yes', 1]) {
      await rejects(
        engine.drainTo({ address: 'bcrt1qdest', destroyAssets }),
        'INVALID_PARAMS',
        /destroys the wallet's RGB assets/
      );
      await rejects(
        engine.beginEnd.drainToBegin({ address: 'bcrt1qdest', destroyAssets }),
        'INVALID_PARAMS',
        /destroyAssets: true/
      );
    }
    await rejects(engine.drainTo(), 'INVALID_PARAMS', /destroyAssets/);
    assert.deepEqual(names().slice(before), []);
  });

  it('checks destroyAssets before the wallet state and the keys', async () => {
    const watchOnly = await ready({ keys: WATCH_ONLY });
    await rejects(
      watchOnly.engine.drainTo({ address: 'bcrt1qdest' }),
      'INVALID_PARAMS',
      /destroyAssets/
    );
    await rejects(
      watchOnly.engine.drainTo(DRAIN),
      'UNSUPPORTED_CAPABILITY',
      /needs the mnemonic/
    );
    const { engine } = create();
    await rejects(
      engine.drainTo({ address: 'bcrt1qdest' }),
      'INVALID_PARAMS',
      /destroyAssets/
    );
    await engine.destroy();
    await rejects(
      engine.drainTo({ address: 'bcrt1qdest' }),
      'INVALID_PARAMS',
      /destroyAssets/
    );
    await rejects(engine.drainTo(DRAIN), 'WALLET_DISPOSED');
  });

  it("is rgb-lib-wasm's one-step drainTo; resolves with the txid", async () => {
    const { engine, runtime, names } = await ready();
    assert.equal(await engine.drainTo(DRAIN), TXID);
    const drain = runtime.calls.find((c) => c.name === 'drainTo');
    // online, address, feeRate, signal
    assert.equal(drain.args.length, 4);
    assert.deepEqual(drain.args.slice(1, 3), ['bcrt1qdest', 2n]);
    assert.ok(!names().includes('drainToBegin'));
    assert.ok(!names().includes('drainToEnd'));
    assert.ok(!names().includes('signPsbt'));
  });

  it('beginEnd.drainToBegin reserves the inputs and drainToEnd submits', async () => {
    const { engine, runtime } = await ready({
      overrides: { drainToBegin: async () => STAND_PSBT },
    });
    assert.equal(await engine.beginEnd.drainToBegin(DRAIN), STAND_PSBT);
    const begin = runtime.calls.find((c) => c.name === 'drainToBegin');
    assert.equal(begin.args[3], false);
    assert.equal(
      await engine.beginEnd.drainToEnd({ signedPsbt: 'signed-elsewhere' }),
      TXID
    );
    assert.equal(runtime.calls.at(-1).args[1], 'signed-elsewhere');
  });

  it('a watch-only wallet can begin a drain', async () => {
    const { engine, names } = await ready({ keys: WATCH_ONLY });
    assert.equal(await engine.beginEnd.drainToBegin(DRAIN), 'psbt-drain');
    assert.ok(names().includes('drainToBegin'));
  });

  it('a runtime without drainTo or drainToBegin is UNSUPPORTED_CAPABILITY', async () => {
    const { engine } = await ready(without('drainTo'));
    await rejects(engine.drainTo(DRAIN), 'UNSUPPORTED_CAPABILITY');
    const other = await ready(without('drainToBegin'));
    await rejects(
      other.engine.beginEnd.drainToBegin(DRAIN),
      'UNSUPPORTED_CAPABILITY'
    );
  });
});

describe('deleteTransfers (core WalletMaintenanceApi)', () => {
  it('passes the batch or null and the flag', async () => {
    const { engine, runtime } = await ready();
    assert.equal(await engine.deleteTransfers(), true);
    assert.equal(await engine.deleteTransfers({ batchTransferIdx: 3 }), true);
    await engine.deleteTransfers({ noAssetOnly: true });
    assert.deepEqual(
      runtime.calls
        .filter((c) => c.name === 'deleteTransfers')
        .map((c) => c.args),
      [
        [null, false],
        [3, false],
        [null, true],
      ]
    );
  });

  it('refuses a bad batch index', async () => {
    const { engine } = await ready();
    await assert.rejects(
      engine.deleteTransfers({ batchTransferIdx: -1 }),
      (e) => isEngineError(e) && /batchTransferIdx/.test(e.message)
    );
  });

  it('the engine-only names are gone', () => {
    for (const name of [
      'drainWalletTo',
      'drainWalletBegin',
      'drainWalletEnd',
      'deleteFailedTransfers',
    ])
      assert.equal(typeof RgbLibWeb.prototype[name], 'undefined', name);
  });
});

describe('link', () => {
  const LINK = { assetId: ASSET_ID, linkedToContract: 'rgb:other' };

  it("link is rgb-lib-wasm's one-step link", async () => {
    const { engine, runtime, names } = await ready();
    const result = await engine.link(LINK);
    assert.deepEqual(result, { txid: TXID, batchTransferIdx: 6, entropy: 1n });
    const link = runtime.calls.find((c) => c.name === 'link');
    // online, assetId, linkedToContract, feeRate, minConfirmations,
    // skipContractChecks, signal
    assert.equal(link.args.length, 7);
    assert.deepEqual(link.args.slice(1, 6), [
      ASSET_ID,
      'rgb:other',
      link.args[3],
      1,
      false,
    ]);
    assert.ok(!names().includes('linkBegin'));
    assert.ok(!names().includes('linkEnd'));
  });

  it('linkBegin returns the PSBT, txid and batch', async () => {
    const { engine } = await ready({
      overrides: {
        linkBegin: async () => ({
          psbt: STAND_PSBT,
          batchTransferIdx: 6,
          details: {},
        }),
      },
    });
    const begun = await engine.linkBegin({ ...LINK, minConfirmations: 2 });
    assert.equal(begun.psbt, STAND_PSBT);
    assert.equal(begun.batchTransferIdx, 6);
    assert.match(begun.txid, /^[0-9a-f]{64}$/);
    assert.deepEqual(await engine.linkEnd({ signedPsbt: 'signed-elsewhere' }), {
      txid: TXID,
      batchTransferIdx: 6,
      entropy: 1n,
    });
  });

  it('on mainnet needs allowRecklessSchemas', async () => {
    const { engine } = await ready({
      params: {
        network: 'mainnet',
        indexerUrl: 'https://esplora.example/api',
        proxyEndpoint: 'rpcs://proxy.example/json-rpc',
      },
    });
    await rejects(
      engine.link(LINK),
      'UNSUPPORTED_CAPABILITY',
      /allowRecklessSchemas/
    );
  });
});

describe('checkProxyUrl and fillSpvProofs (no wallet)', () => {
  it('checkProxyUrl passes the HTTP form of an rpc URL', async () => {
    const runtime = createFakeRuntime();
    await RgbLibWeb.checkProxyUrl('rpcs://proxy.example/json-rpc', {
      runtime,
    });
    await RgbLibWeb.checkProxyUrl('http://127.0.0.1:3000/json-rpc', {
      runtime,
    });
    assert.deepEqual(
      runtime.calls.map((c) => [c.name, c.args[0]]),
      [
        ['checkProxyUrl', 'https://proxy.example/json-rpc'],
        ['checkProxyUrl', 'http://127.0.0.1:3000/json-rpc'],
      ]
    );
  });

  it('checkProxyUrl refuses a URL of another scheme before any call', async () => {
    const runtime = createFakeRuntime();
    await rejects(
      RgbLibWeb.checkProxyUrl('ftp://proxy.example', { runtime }),
      'INVALID_CONFIG'
    );
    assert.deepEqual(runtime.calls, []);
  });

  it('checkProxyUrl maps a proxy of another version to its rgb-lib error', async () => {
    const runtime = createFakeRuntime({
      overrides: {
        checkProxyUrl: async () => {
          throw rgbLibError(
            'InvalidProxyProtocol',
            'Invalid proxy protocol version: 0.1',
            { version: '0.1' }
          );
        },
      },
    });
    await assert.rejects(
      RgbLibWeb.checkProxyUrl('rpc://127.0.0.1:3000/json-rpc', { runtime }),
      (e) => isEngineError(e) && e.operation === 'checkProxyUrl'
    );
  });

  it('fillSpvProofs sends the indexer and returns the new bytes', async () => {
    const runtime = createFakeRuntime({
      overrides: {
        fillSpvProofs: async () => ({
          withoutProof: [],
          rewritten: true,
          consignment: new Uint8Array([7]),
        }),
      },
    });
    const result = await RgbLibWeb.fillSpvProofs('AQID', {
      network: 'regtest',
      indexerUrl: 'http://127.0.0.1:8094/regtest/api',
      runtime,
    });
    assert.deepEqual([...result.consignment], [7]);
    assert.deepEqual(result.withoutProof, []);
    const [bytes, indexer] = runtime.calls[0].args;
    assert.deepEqual([...bytes], [1, 2, 3]);
    assert.deepEqual(indexer, {
      Esplora: { url: 'http://127.0.0.1:8094/regtest/api' },
    });
  });

  it('fillSpvProofs leaves consignment out when nothing changed', async () => {
    const result = await RgbLibWeb.fillSpvProofs('AQID', {
      network: 'regtest',
      indexerUrl: 'http://127.0.0.1:8094/regtest/api',
      runtime: createFakeRuntime(),
    });
    assert.equal('consignment' in result, false);
  });

  it('fillSpvProofs needs an indexer on regtest', async () => {
    const runtime = createFakeRuntime();
    await rejects(
      RgbLibWeb.fillSpvProofs('AQID', { network: 'regtest', runtime }),
      'INVALID_CONFIG'
    );
    assert.deepEqual(runtime.calls, []);
  });

  it('a runtime without them is UNSUPPORTED_CAPABILITY', async () => {
    const runtime = createFakeRuntime({
      overrides: { checkProxyUrl: undefined, fillSpvProofs: undefined },
    });
    await rejects(
      RgbLibWeb.checkProxyUrl('rpc://127.0.0.1:3000/json-rpc', { runtime }),
      'UNSUPPORTED_CAPABILITY'
    );
    await rejects(
      RgbLibWeb.fillSpvProofs('AQID', {
        network: 'regtest',
        indexerUrl: 'http://127.0.0.1:8094/regtest/api',
        runtime,
      }),
      'UNSUPPORTED_CAPABILITY'
    );
  });
});
