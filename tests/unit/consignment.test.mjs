// RgbLibWeb.inspectConsignment() and validateConsignmentOffchain(): the
// arguments they pass to rgb-lib-wasm, the checks before it, and how its
// results and errors come back. The decoded shapes are in the golden file.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEngineError } from '@utexo/rgb-sdk-core';
import { RgbLibWeb } from '../../dist/index.mjs';
import { TXID, createFakeRuntime } from '../fake-rgb-lib-wasm.mjs';
import { sample } from '../fixtures/lib.mjs';
import * as inspected from '../fixtures/rgb-lib-wasm-1.0.0-beta.7/inspectConsignment.mjs';

const INSPECTION = sample(inspected, 'receiver: received NIA consignment');
const BYTES = new Uint8Array([1, 2, 3]);
const BASE64 = 'AQID';

function fake(overrides = {}) {
  return createFakeRuntime({
    overrides: {
      inspectConsignment: () => structuredClone(INSPECTION),
      validateConsignmentOffchain: () => ({ valid: true, warnings: [] }),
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
    value.witnesses[0].closeMethod = 'OpretFirst';
    const runtime = fake({ inspectConsignment: () => value });
    await rejects(inspect(BYTES, {}, runtime), 'INVALID_NATIVE_RESPONSE');
  });
});

describe('RgbLibWeb.validateConsignmentOffchain', () => {
  it('passes the bytes, the txid in lower case and the wasm network', async () => {
    const { calls } = await validate(BASE64, { txid: TXID.toUpperCase() });
    assert.deepEqual(calls[0].args, [BYTES, TXID, 'Regtest']);
    const utexo = await validate(BYTES, { network: 'utexo' });
    assert.equal(utexo.calls[0].args[2], 'Signet');
  });

  it('gives valid with its warnings, an empty list when none', async () => {
    assert.deepEqual((await validate(BYTES)).value, {
      valid: true,
      warnings: [],
    });
    const none = fake({
      validateConsignmentOffchain: () => ({ valid: true }),
    });
    assert.deepEqual((await validate(BYTES, {}, none)).value, {
      valid: true,
      warnings: [],
    });
  });

  for (const error of ['invalid', 'resolver', 'external_anchors', 'unexpected'])
    it(`gives valid: false for "${error}", not a rejection`, async () => {
      const runtime = fake({
        validateConsignmentOffchain: () => ({
          valid: false,
          error,
          details: 'why',
        }),
      });
      assert.deepEqual((await validate(BYTES, {}, runtime)).value, {
        valid: false,
        error,
        details: 'why',
      });
    });

  it('rejects an unknown error kind as INVALID_NATIVE_RESPONSE', async () => {
    const runtime = fake({
      validateConsignmentOffchain: () => ({
        valid: false,
        error: 'imaginary',
        details: 'why',
      }),
    });
    await rejects(validate(BYTES, {}, runtime), 'INVALID_NATIVE_RESPONSE');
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

  it('maps a runtime error to its code', async () => {
    const runtime = fake({
      validateConsignmentOffchain: () => {
        throw new Error('Invalid TXID');
      },
    });
    const error = await validate(BYTES, {}, runtime).catch((e) => e);
    assert.ok(isEngineError(error));
    assert.equal(error.operation, 'validateConsignmentOffchain');
  });
});
