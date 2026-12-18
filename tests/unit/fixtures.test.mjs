// The rgb-lib-wasm fixtures (ADR-0002 step 0) load back without loss and
// match the installed runtime. A runtime upgrade shows here until the fixtures
// are captured again (`npm run capture:fixtures`).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describeTypes, toSource } from '../fixtures/source.mjs';
import { loadFixtures } from '../golden/runner.mjs';

/** The rgb-lib-wasm commit the handmade shapes follow (tag v1.0.0-beta.9). */
const RUST_COMMIT = '1e1a34e3ce4594ffb2166f92ea458fb9031c9e17';

/**
 * The captures are still of beta.8: the stand could not be brought up for
 * the beta.9 upgrade. beta.9 changes no captured shape except two that
 * `handmade.mjs` covers (an IFA/BFA ticker may be null, `inspectPsbt`'s
 * `feeSat` may be null), so the beta.8 captures stand for beta.9 until the
 * next capture. Only this pair is accepted: any other runtime fails.
 */
const PENDING_RECAPTURE = {
  captured: {
    version: '1.0.0-beta.8',
    wasmSha256:
      'f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7',
  },
  installed: {
    version: '1.0.0-beta.9',
    wasmSha256:
      '41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d',
  },
};

const require = createRequire(import.meta.url);
const pkgDir = path.dirname(
  require.resolve('@utexo/rgb-lib-wasm/package.json')
);
const installed = {
  version: JSON.parse(
    fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')
  ).version,
  wasmSha256: createHash('sha256')
    .update(fs.readFileSync(path.join(pkgDir, 'rgb_lib_wasm_bindings_bg.wasm')))
    .digest('hex'),
};

const mods = await loadFixtures();
const HANDMADE = new Set(['handmade', 'negative']);
const captured = Object.entries(mods).filter(([f]) => !HANDMADE.has(f));
const evaluate = (source) => (0, eval)(`(${source})`);

describe('rgb-lib-wasm fixtures', () => {
  it('were captured from the installed runtime', () => {
    for (const [file, mod] of captured) {
      assert.equal(mod.meta.runtime, '@utexo/rgb-lib-wasm', file);
      assert.equal(mod.meta.source, 'captured', file);
      const pending =
        installed.version === PENDING_RECAPTURE.installed.version &&
        installed.wasmSha256 === PENDING_RECAPTURE.installed.wasmSha256 &&
        mod.meta.version === PENDING_RECAPTURE.captured.version &&
        mod.meta.wasmSha256 === PENDING_RECAPTURE.captured.wasmSha256;
      if (!pending) {
        assert.equal(mod.meta.version, installed.version, `${file}: recapture`);
        assert.equal(
          mod.meta.wasmSha256,
          installed.wasmSha256,
          `${file}: recapture`
        );
      }
      assert.equal(typeof mod.meta.capturedAt, 'number', file);
    }
  });

  it('keep every recorded kind (BigInt, Map, undefined) at every path', () => {
    for (const [file, mod] of captured) {
      if (file === 'errors') continue;
      for (const s of mod.samples) {
        assert.deepEqual(
          describeTypes(s.value),
          s.types,
          `${file}: ${s.label}`
        );
      }
    }
  });

  it('read back equal from their source text', () => {
    const all = [
      ...captured
        .filter(([f]) => f !== 'errors')
        .flatMap(([, m]) => m.samples.map((s) => s.value)),
      ...mods.handmade.cases.map((c) => c.value),
      ...mods.negative.cases.map((c) => c.value),
    ];
    for (const value of all) {
      const back = evaluate(toSource(value));
      assert.deepStrictEqual(back, value);
      assert.deepEqual(describeTypes(back), describeTypes(value));
    }
  });

  it('cover the values the engine decodes', () => {
    for (const method of [
      'getBtcBalance',
      'listUnspents',
      'listTransactions',
      'listTransfers',
      'listAssets',
      'getAssetBalance',
      'issueAssetNia',
      'issueAssetIfa',
      'blindReceive',
      'witnessReceive',
      'invoiceData',
      'refresh',
      'sendEnd',
      'inflateEnd',
      'createUtxosEnd',
      'sendBtcEnd',
      'failTransfers',
    ]) {
      assert.ok(mods[method]?.samples.length > 0, `no captured ${method}`);
    }
    // The stand may have no fee data: then the fee rate is a handmade case.
    assert.ok(
      mods.getFeeEstimation?.samples.length > 0 ||
        mods.handmade.cases.some((c) => c.method === 'getFeeEstimation'),
      'no getFeeEstimation sample'
    );
    const values = (m) => mods[m].samples.map((s) => s.value);
    assert.ok(
      values('listTransfers')
        .flat()
        .some((t) => 'receiveAmountPolicy' in t && !('consignmentPath' in t)),
      'a beta.8 transfer: receiveAmountPolicy, no consignmentPath'
    );
    assert.ok(
      values('listAssets').some((a) => a.nia?.length && a.ifa?.length),
      'NIA and IFA in one listAssets'
    );
    assert.ok(
      values('refresh').some((r) => r instanceof Map && r.size > 0),
      'a non-empty refresh Map'
    );
    assert.ok(mods.errors.samples.length > 0, 'runtime rejections');
  });

  it('build AssignmentsCollection as beta.8 does', () => {
    // rgb-lib-wasm 1.0.0-beta.8: an error's fields are camelCase, this too.
    const found = [];
    const walk = (value) => {
      if (value instanceof Map) return value.forEach(walk);
      if (value === null || typeof value !== 'object') return;
      if ('nonFungible' in value) found.push(value);
      Object.values(value).forEach(walk);
    };
    for (const file of HANDMADE)
      mods[file].cases
        // A negative case may add an unknown key on purpose.
        .filter((c) => c.kind !== 'unknown-key')
        .forEach((c) => walk(c.value));
    assert.ok(found.length >= 2);
    for (const a of found) {
      assert.deepEqual(Object.keys(a).sort(), [
        'fungible',
        'inflation',
        'link',
        'mint',
        'nonFungible',
      ]);
      assert.equal(typeof a.fungible, 'bigint');
      assert.equal(typeof a.inflation, 'bigint');
      assert.equal(typeof a.mint, 'bigint');
      assert.equal(typeof a.nonFungible, 'boolean');
      assert.equal(typeof a.link, 'boolean');
    }
  });

  it('mark handmade samples as handmade, with what they are built on', () => {
    for (const file of HANDMADE) {
      assert.equal(mods[file].meta.source, 'handmade', file);
      assert.equal(mods[file].meta.rustCommit, RUST_COMMIT, file);
      for (const c of mods[file].cases) {
        assert.equal(typeof c.method, 'string');
        assert.equal(typeof c.label, 'string');
        if (file === 'negative') {
          assert.equal(typeof c.kind, 'string', c.label);
          assert.equal(typeof c.expect, 'string', c.label);
        } else {
          assert.equal(typeof c.basedOn, 'string', c.label);
        }
      }
    }
  });
});
