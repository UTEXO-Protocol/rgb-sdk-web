// RgbLibWeb.inspectConsignment() and validateConsignmentOffchain(): the
// arguments they pass to rgb-lib-wasm, the checks before it, and how its
// results and errors come back. The decoded shapes are in the golden file.
// The offchain validation is gone with rgb-lib-wasm 1.0.0-beta.8.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { TXID, createFakeRuntime } from '../fake-rgb-lib-wasm.mjs';
import { sample } from '../fixtures/lib.mjs';
import * as inspected from '../fixtures/rgb-lib-wasm-1.0.0-beta.8/inspectConsignment.mjs';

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

  it('decodes the result: u64 as strings, absent fields left out', async () => {
    const { value } = await inspect(BYTES);
    assert.equal(value.assetSchema, 'Nia');
    assert.equal(value.genesis.issuedSupply, '1500');
    assert.equal('maxSupply' in value.genesis, false);
    const [witness] = value.witnesses;
    assert.equal(witness.closeMethod, 'OpretFirst');
    const [revealed, concealed] = witness.operations[0].transitions[0].outputs;
    assert.equal(typeof revealed.blinding, 'string');
    assert.equal('txid' in concealed, false);
    assert.equal(concealed.isConcealed, true);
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
