// RgbLibWeb.inspectConsignment(), validateConsignment() and
// validateConsignmentOffchain(): the
// arguments they pass to rgb-lib-wasm, the checks before it, and how its
// results and errors come back. The decoded shapes are in the golden file.
// The offchain validation is gone with rgb-lib-wasm 1.0.0-beta.8.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { TXID, createFakeRuntime, rgbLibError } from '../fake-rgb-lib-wasm.mjs';
import { sample } from '../fixtures/lib.mjs';
import * as inspected from '../fixtures/rgb-lib-wasm-1.0.0-beta.9/inspectConsignment.mjs';

const INSPECTION = sample(inspected, 'receiver: received NIA consignment');
const BYTES = new Uint8Array([1, 2, 3]);
const BASE64 = 'AQID';

function fake(overrides = {}) {
  return createFakeRuntime({
    overrides: {
      inspectConsignment: () => structuredClone(INSPECTION),
      ...overrides,
    },
  });
}

async function rejects(promise, code) {
  await assert.rejects(promise, (error) => {
    assert.ok(isEngineError(error), String(error));
    assert.equal(error.code, code, error.message);
    return true;
  });
}

const inspect = (input, options, runtime = fake()) =>
  RgbLibWeb.inspectConsignment(input, { ...options, runtime }).then(
    (value) => ({ value, calls: runtime.calls })
  );

const validate = (input, params, runtime = fake()) =>
  RgbLibWeb.validateConsignmentOffchain(input, {
    txid: TXID,
    network: 'regtest',
    ...params,
    runtime,
  }).then((value) => ({ value, calls: runtime.calls }));

describe('RgbLibWeb.inspectConsignment', () => {
  it('passes a copy of the bytes, and base64 as the same bytes', async () => {
    const fromBytes = await inspect(BYTES);
    const fromBase64 = await inspect(BASE64);
    const [sent] = fromBytes.calls[0].args;
    assert.deepEqual(sent, BYTES);
    assert.notEqual(sent, BYTES);
    assert.deepEqual(fromBase64.calls[0].args[0], BYTES);
  });

  it('maps the bundle filter, terminals by default', async () => {
    const filter = async (bundleFilter) =>
      (await inspect(BYTES, { bundleFilter })).calls[0].args[1];
    assert.equal(await filter(undefined), 'Terminals');
    assert.equal(await filter('terminals'), 'Terminals');
    assert.equal(await filter('all'), 'All');
    assert.deepEqual(await filter({ witness: TXID.toUpperCase() }), {
      Witness: TXID,
    });
  });

  for (const [label, input] of [
    ['empty bytes', new Uint8Array()],
    ['an empty string', ''],
    ['bad base64', 'not base64!'],
    ['a number', 42],
  ]) {
    it(`rejects ${label} before the runtime`, async () => {
      const runtime = fake();
      await rejects(inspect(input, {}, runtime), 'INVALID_PARAMS');
      assert.equal(runtime.calls.length, 0);
    });
  }

  for (const bundleFilter of ['All', { witness: 'zz' }, { Witness: TXID }]) {
    it(`rejects the bundle filter ${JSON.stringify(bundleFilter)}`, async () => {
      await rejects(inspect(BYTES, { bundleFilter }), 'INVALID_PARAMS');
    });
  }

  it('rejects runtime and wasmUrl together', async () => {
    await rejects(
      RgbLibWeb.inspectConsignment(BYTES, {
        runtime: fake(),
        wasmUrl: '/rgb.wasm',
      }),
      'INVALID_PARAMS'
    );
  });

  it('decodes the result: amounts as bigint, other u64 as strings, absent fields left out', async () => {
    const { value } = await inspect(BYTES);
    assert.equal(value.assetSchema, 'Nia');
    assert.equal(value.genesis.issuedSupply, 1500n);
    assert.equal('maxSupply' in value.genesis, false);
    const [witness] = value.witnesses;
    assert.equal(witness.closeMethod, 'OpretFirst');
    const [revealed, concealed] = witness.operations[0].transitions[0].outputs;
    assert.equal(typeof revealed.blinding, 'string');
    assert.equal('txid' in concealed, false);
    assert.equal(concealed.isConcealed, true);
  });

  for (const schema of ['Uda', 'Cfa'])
    it(`decodes a ${schema} consignment`, async () => {
      const runtime = fake({
        inspectConsignment: () => ({
          ...structuredClone(INSPECTION),
          assetSchema: schema,
        }),
      });
      const { value } = await inspect(BYTES, {}, runtime);
      assert.equal(value.assetSchema, schema);
    });

  it('maps a runtime error to its code', async () => {
    const runtime = fake({
      inspectConsignment: () => {
        throw new Error('Invalid consignment');
      },
    });
    await rejects(inspect(BYTES, {}, runtime), 'INVALID_PARAMS');
  });

  it('rejects an unknown close method as INVALID_NATIVE_RESPONSE', async () => {
    const value = structuredClone(INSPECTION);
    // The beta.7 spelling: beta.8 writes `OpretFirst`.
    value.witnesses[0].closeMethod = 'opretFirst';
    const runtime = fake({ inspectConsignment: () => value });
    await rejects(inspect(BYTES, {}, runtime), 'INVALID_NATIVE_RESPONSE');
  });
});

describe('RgbLibWeb.validateConsignmentOffchain', () => {
  // rgb-lib-wasm 1.0.0-beta.8 removed the offchain validator: after the
  // arguments are checked, the call is UNSUPPORTED_CAPABILITY.
  it('is UNSUPPORTED_CAPABILITY with valid arguments, with no runtime call', async () => {
    for (const input of [BYTES, BASE64]) {
      const runtime = fake();
      const error = await validate(input, {}, runtime).catch((e) => e);
      assert.ok(isEngineError(error), String(error));
      assert.equal(error.code, 'UNSUPPORTED_CAPABILITY');
      assert.equal(error.operation, 'validateConsignmentOffchain');
      assert.equal(runtime.calls.length, 0);
    }
  });

  for (const [label, params] of [
    ['a short txid', { txid: 'ab' }],
    ['a missing txid', { txid: undefined }],
    ['an unknown network', { network: 'liquid' }],
  ]) {
    it(`rejects ${label} before the runtime`, async () => {
      const runtime = fake();
      await rejects(validate(BYTES, params, runtime), 'INVALID_PARAMS');
      assert.equal(runtime.calls.length, 0);
    });
  }

  it('rejects missing params', async () => {
    await rejects(
      RgbLibWeb.validateConsignmentOffchain(BYTES),
      'INVALID_PARAMS'
    );
  });

  it('rejects empty bytes', async () => {
    await rejects(validate(new Uint8Array(0)), 'INVALID_PARAMS');
  });
});

describe('RgbLibWeb.validateConsignment', () => {
  const INDEXER = 'http://127.0.0.1:3002/regtest/api';
  const BLOCK = 'cd'.repeat(32);
  const wire = (extra = {}) => ({
    consignmentId: 'consignment:x',
    isTransfer: true,
    assetId: INSPECTION.assetId,
    assetSchema: 'Nia',
    safeHeight: null,
    witnesses: [
      {
        txid: TXID,
        status: {
          mined: { height: 120, timestamp: 1_700_000_000n, blockHash: BLOCK },
        },
        fromConsignment: false,
      },
    ],
    warnings: [],
    inspection: null,
    ...extra,
  });
  const runtimeWith = (result) =>
    fake({ validateConsignment: async () => result });
  const run = (input, params, runtime = runtimeWith(wire())) =>
    RgbLibWeb.validateConsignment(input, {
      network: 'regtest',
      indexerUrl: INDEXER,
      ...params,
      runtime,
    }).then((value) => ({ value, calls: runtime.calls }));
  const sent = async (params) =>
    (await run(BYTES, params)).calls.find(
      (c) => c.name === 'validateConsignment'
    ).args;

  it('validates the original bytes if the caller reuses a Buffer', async () => {
    const bytes = Buffer.from(BYTES);
    const pending = run(bytes, {});
    bytes.fill(0);
    const { calls } = await pending;
    assert.deepEqual(
      calls.find((c) => c.name === 'validateConsignment').args[0],
      BYTES
    );
  });

  it('passes the bytes, the Esplora indexer and the defaults', async () => {
    const [bytes, indexer, evm, minConf, options, signal] = await sent({});
    assert.deepEqual(bytes, BYTES);
    assert.deepEqual(indexer, { Esplora: { url: INDEXER } });
    assert.ok(evm instanceof Map);
    assert.equal(evm.size, 0);
    assert.equal(minConf, null);
    assert.deepEqual(options, {
      bitcoinNetwork: 'Regtest',
      offchainTxid: null,
      expectedAssetId: null,
      inspect: null,
    });
    assert.equal(signal, null);
    const base64 = await run(BASE64, {});
    assert.deepEqual(
      base64.calls.find((c) => c.name === 'validateConsignment').args[0],
      BYTES
    );
  });

  it('maps the options: EVM chain IDs as BigInt, txid lowercased, the bundle filter', async () => {
    const [, , evm, minConf, options] = await sent({
      evmRpcUrls: { 42161: 'https://arb.example', 1: 'http://eth.example' },
      minConfirmations: 6,
      txid: TXID.toUpperCase(),
      expectedAssetId: 'rgb:asset',
      inspect: { witness: TXID },
    });
    assert.deepEqual(
      [...evm],
      [
        [1n, 'http://eth.example'],
        [42161n, 'https://arb.example'],
      ]
    );
    assert.equal(minConf, 6);
    assert.deepEqual(options, {
      bitcoinNetwork: 'Regtest',
      offchainTxid: TXID,
      expectedAssetId: 'rgb:asset',
      inspect: { Witness: TXID },
    });
    assert.equal((await sent({ inspect: 'all' }))[4].inspect, 'All');
    assert.equal(
      (await sent({ network: 'utexo' }))[4].bitcoinNetwork,
      'Signet'
    );
  });

  it('defaults the indexer to the network one, and needs one where there is none', async () => {
    const runtime = runtimeWith(wire());
    await RgbLibWeb.validateConsignment(BYTES, { network: 'utexo', runtime });
    assert.deepEqual(runtime.calls[0].args[1], {
      Esplora: { url: 'https://dev.esplora-01.mint.utexo.com' },
    });
    const main = runtimeWith(wire());
    await RgbLibWeb.validateConsignment(BYTES, {
      network: 'mainnet',
      runtime: main,
    });
    assert.deepEqual(main.calls[0].args[1], {
      Esplora: { url: 'https://esplora-01.mint.utexo.com' },
    });
    const sig = runtimeWith(wire());
    await RgbLibWeb.validateConsignment(BYTES, {
      network: 'signet',
      runtime: sig,
    });
    assert.deepEqual(sig.calls[0].args[1], {
      Esplora: { url: 'https://sandbox.esplora-01.mint.utexo.com' },
    });
    for (const network of ['regtest', 'signet_custom']) {
      await rejects(
        RgbLibWeb.validateConsignment(BYTES, { network, runtime: fake() }),
        'INVALID_CONFIG'
      );
    }
    await rejects(
      run(BYTES, { indexerUrl: 'ssl://electrum.example:50002' }),
      'UNSUPPORTED_CAPABILITY'
    );
  });

  it('decodes a valid consignment: numbers, statuses, warnings, inspection', async () => {
    const value = wire({
      safeHeight: 115,
      witnesses: [
        ...wire().witnesses,
        { txid: 'ef'.repeat(32), status: 'tentative', fromConsignment: true },
        { txid: '01'.repeat(32), status: 'archived', fromConsignment: false },
        { txid: '02'.repeat(32), status: 'ignored', fromConsignment: false },
      ],
      warnings: [
        { unsafeHistory: { txids: ['ef'.repeat(32)] } },
        { invalidSpvProof: { bundleId: 'bundle:x', txid: TXID } },
        { other: { details: 'something' } },
      ],
      inspection: structuredClone(INSPECTION),
    });
    const { value: result } = await run(BYTES, {}, runtimeWith(value));
    const inspection = (await inspect(BYTES)).value;
    assert.deepEqual(result, {
      valid: true,
      consignmentId: 'consignment:x',
      isTransfer: true,
      assetId: INSPECTION.assetId,
      assetSchema: 'Nia',
      safeHeight: 115,
      witnesses: [
        {
          txid: TXID,
          status: {
            type: 'mined',
            height: 120,
            timestamp: 1_700_000_000,
            blockHash: BLOCK,
          },
          fromConsignment: false,
        },
        {
          txid: 'ef'.repeat(32),
          status: { type: 'tentative' },
          fromConsignment: true,
        },
        {
          txid: '01'.repeat(32),
          status: { type: 'archived' },
          fromConsignment: false,
        },
        {
          txid: '02'.repeat(32),
          status: { type: 'ignored' },
          fromConsignment: false,
        },
      ],
      warnings: [
        { type: 'unsafeHistory', txids: ['ef'.repeat(32)] },
        { type: 'invalidSpvProof', bundleId: 'bundle:x', txid: TXID },
        { type: 'other', details: 'something' },
      ],
      inspection,
    });
    // Absent options are left out.
    const plain = (await run(BYTES, {})).value;
    assert.equal('safeHeight' in plain, false);
    assert.equal('inspection' in plain, false);
    const noHash = wire();
    noHash.witnesses[0].status.mined.blockHash = null;
    const mined = (await run(BYTES, {}, runtimeWith(noHash))).value.witnesses[0]
      .status;
    assert.equal('blockHash' in mined, false);
  });

  for (const schema of ['Uda', 'Cfa'])
    it(`decodes a valid ${schema} consignment and its inspection`, async () => {
      const inspection = {
        ...structuredClone(INSPECTION),
        assetSchema: schema,
      };
      const value = wire({ assetSchema: schema, inspection });
      const { value: result } = await run(BYTES, {}, runtimeWith(value));
      assert.equal(result.assetSchema, schema);
      assert.equal(result.inspection.assetSchema, schema);
    });

  it('rejects unknown statuses, warnings and schemas as INVALID_NATIVE_RESPONSE', async () => {
    const bad = [
      wire({
        witnesses: [{ txid: TXID, status: 'pending', fromConsignment: false }],
      }),
      wire({
        witnesses: [
          { txid: TXID, status: { orphaned: {} }, fromConsignment: false },
        ],
      }),
      wire({ warnings: [{ future: { details: 'x' } }] }),
      wire({ warnings: ['unsafeHistory'] }),
      wire({ assetSchema: 'Rgb25' }),
      wire({ safeHeight: -1 }),
      wire({ witnesses: 'none' }),
    ];
    for (const value of bad)
      await rejects(
        run(BYTES, {}, runtimeWith(value)),
        'INVALID_NATIVE_RESPONSE'
      );
  });

  it('resolves valid: false for the verdicts of rgb-lib', async () => {
    const cases = [
      [
        rgbLibError(
          'ConsignmentValidationFailed',
          'Consignment validation failed: bad seal',
          { details: 'bad seal' }
        ),
        { valid: false, error: 'invalid', details: 'bad seal' },
      ],
      [
        rgbLibError('ConsignmentRejected', 'Consignment rejected: a', {
          opouts: ['a'],
        }),
        { valid: false, error: 'rejected', details: 'Consignment rejected: a' },
      ],
      [
        rgbLibError('MintLockNotFound', 'Mint lock not found: x', {
          opid: 'x',
        }),
        {
          valid: false,
          error: 'mint_unconfirmed',
          details: 'Mint lock not found: x',
        },
      ],
      [
        rgbLibError('AssetIdMismatch', 'mismatch', {
          expected: 'a',
          actual: 'b',
        }),
        { valid: false, error: 'asset_mismatch', details: 'mismatch' },
      ],
      [
        rgbLibError('OffchainTxidNotFound', 'not found', { txid: TXID }),
        { valid: false, error: 'txid_not_found', details: 'not found' },
      ],
    ];
    for (const [error, expected] of cases) {
      const runtime = fake({
        validateConsignment: async () => {
          throw error;
        },
      });
      assert.deepEqual((await run(BYTES, {}, runtime)).value, expected);
    }
  });

  it('rejects other runtime errors with their codes', async () => {
    const cases = [
      [
        rgbLibError('InvalidConsignment', 'Invalid consignment'),
        'INVALID_PARAMS',
      ],
      [rgbLibError('Aborted', 'Aborted'), 'ABORTED'],
      [
        rgbLibError('Network', 'Network error: down', { details: 'down' }),
        'NATIVE_ERROR',
      ],
      [
        rgbLibError('Indexer', 'Indexer error: down', { details: 'down' }),
        'NATIVE_ERROR',
      ],
      [new Error('not an rgb-lib error'), 'NATIVE_ERROR'],
    ];
    for (const [error, code] of cases) {
      const runtime = fake({
        validateConsignment: async () => {
          throw error;
        },
      });
      const rejection = await run(BYTES, {}, runtime).catch((e) => e);
      assert.ok(isEngineError(rejection), String(rejection));
      assert.equal(rejection.code, code, error.message);
      assert.equal(rejection.operation, 'validateConsignment');
    }
  });

  it('passes the signal, and an aborted one rejects with ABORTED before the runtime', async () => {
    const controller = new AbortController();
    const [, , , , , signal] = await sent({ signal: controller.signal });
    assert.equal(signal, controller.signal);
    controller.abort();
    const runtime = runtimeWith(wire());
    await rejects(
      run(BYTES, { signal: controller.signal }, runtime),
      'ABORTED'
    );
    assert.equal(
      runtime.calls.some((c) => c.name === 'validateConsignment'),
      false
    );
    await rejects(run(BYTES, { signal: {} }), 'INVALID_PARAMS');
  });

  it('checks the arguments before the runtime', async () => {
    const bad = [
      [BYTES, null],
      [BYTES, { network: 'moon' }],
      [new Uint8Array(0), {}],
      ['not base64!', {}],
      [BYTES, { indexerUrl: 42 }],
      [BYTES, { indexerUrl: 'ftp://x' }],
      [BYTES, { evmRpcUrls: { 0: 'https://x' } }],
      [BYTES, { evmRpcUrls: { x: 'https://x' } }],
      [BYTES, { evmRpcUrls: { 1: 'ws://x' } }],
      [BYTES, { evmRpcUrls: 'https://x' }],
      [BYTES, { evmRpcUrls: [] }],
      [BYTES, { evmRpcUrls: new Map([[1n, 'https://x']]) }],
      [BYTES, { minConfirmations: 256 }],
      [BYTES, { minConfirmations: 1.5 }],
      [BYTES, { txid: 'ab' }],
      [BYTES, { expectedAssetId: '' }],
      [BYTES, { inspect: 'some' }],
      [BYTES, { inspect: { witness: 'x' } }],
    ];
    for (const [input, params] of bad) {
      const runtime = runtimeWith(wire());
      const error = await RgbLibWeb.validateConsignment(
        input,
        params === null
          ? null
          : { network: 'regtest', indexerUrl: INDEXER, ...params, runtime }
      ).catch((e) => e);
      assert.ok(isEngineError(error), `${JSON.stringify(params)}: ${error}`);
      assert.ok(
        ['INVALID_PARAMS', 'INVALID_CONFIG'].includes(error.code),
        `${JSON.stringify(params)}: ${error.code}`
      );
      assert.equal(error.operation, 'validateConsignment');
      assert.equal(runtime.calls.length, 0);
    }
  });
});

describe('RgbLibWeb.validateConsignmentOffchain points to validateConsignment', () => {
  it('names validateConsignment in its message', async () => {
    const error = await validate(BYTES, {}).catch((e) => e);
    assert.equal(error.code, 'UNSUPPORTED_CAPABILITY');
    assert.match(error.message, /validateConsignment\(\)/);
  });
});
