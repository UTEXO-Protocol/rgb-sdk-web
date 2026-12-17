/**
 * E2E harness page: the BUILT engine (`dist/`) over the real
 * `@utexo/rgb-lib-wasm`, exposed on `window.harness`.
 * The page passes no runtime: `init()` loads the WASM from its default URL,
 * next to the bundle, as in an app.
 *
 *   boot(cfgJson)        — new RgbLibWeb → init → unlock
 *   start(cfgJson)       — generateKeys → RgbLibWeb.create, no unlock
 *   boot({ capture: true }) records raw runtime values (capture.mjs);
 *   label(name) tags the next records; takeCapture() returns and clears them
 *   boot({ raw: true }) allows raw(operation, params) — the operations of
 *   raw.mjs, which the public API does not have
 *   call(method, args)   — call a wallet method, or `carrier.method`
 *   callStatic(method, args) — call a static RgbLibWeb method; after
 *   boot({ capture: true }) its last argument gets the recording runtime
 *   failNextSign()       — the next signing throws, once
 *   get(property)        — read a wallet property ('capabilities')
 *
 * Results cross the page boundary as JSON `{ ok, value | error }`; an error
 * keeps `code` and `operation`, so specs can assert engine error codes.
 */
import initRgbLibWasm, * as rgbLibWasm from '@utexo/rgb-lib-wasm';
import { LogLevel, generateKeys, logger } from '@utexo/rgb-sdk-core';
import { recordingRuntime } from './capture.mjs';
import { rawAccess } from './raw.mjs';
import {
  RgbLibWeb,
  generateKeys as generateKeysFromPackage,
} from '../../../dist/index.mjs';

// The core logger prints only errors by default; the VSS specs read warnings.
logger.setLevel(LogLevel.WARN);

let wallet = null;
let rawOperations = null;
/** The recording runtime of a capture boot, for callStatic. */
let staticRuntime = null;
let captureLabel = 'unlabeled';
const captured = [];
const statusEl = document.getElementById('status');

// Bytes cross the page boundary as { $bytes: [...] }, both ways. A bigint
// (every RGB amount) goes out as { $bigint: '<decimal>' }; client.mjs revives it.
const enc = (v) =>
  JSON.stringify(v ?? null, (_k, x) =>
    typeof x === 'bigint'
      ? { $bigint: x.toString() }
      : x instanceof Uint8Array
        ? { $bytes: Array.from(x) }
        : x
  );
const dec = (json) =>
  JSON.parse(json, (_k, x) =>
    Array.isArray(x?.$bytes) ? Uint8Array.from(x.$bytes) : x
  );

async function run(fn) {
  try {
    return enc({ ok: true, value: await fn() });
  } catch (e) {
    return enc({
      ok: false,
      error: {
        name: e?.name,
        code: e?.code,
        operation: e?.operation,
        message: e?.message ?? String(e),
        cause: e?.cause?.message,
        // WALLET_SETTING_MISMATCH details (core WalletSettingMismatchError).
        setting: e?.setting,
        expected: e?.expected,
        provided: e?.provided,
      },
    });
  }
}

function live() {
  if (!wallet) throw new Error('harness.boot() first');
  return wallet;
}

// failNextSign(): the next signing in the page throws, once.
let failSign = false;
const { signPsbt } = rgbLibWasm.Wallet.prototype;
rgbLibWasm.Wallet.prototype.signPsbt = function (...args) {
  if (failSign) {
    failSign = false;
    throw 'signing failed';
  }
  return signPsbt.apply(this, args);
};

window.harness = {
  ready: false,

  failNextSign: () => {
    failSign = true;
  },

  /**
   * cfg: { indexerUrl, proxyEndpoint, mnemonic?, dataDir?, unlock?, vssUrl?,
   * vss?, evmRpcUrls?, evmMintLockBlocks?, reuseAddresses?,
   * reuseColoredAddresses? }.
   * A fresh dataDir per boot unless the spec passes one (persistence specs).
   */
  boot: (cfgJson) =>
    run(async () => {
      const cfg = JSON.parse(cfgJson);
      const mnemonic = cfg.mnemonic ?? (await generateKeys('regtest')).mnemonic;
      const dataDir = cfg.dataDir ?? `e2e-${Date.now().toString(16)}`;
      let runtime;
      if (cfg.capture) {
        // The same module the package loads; init() is a no-op once loaded.
        await initRgbLibWasm();
        runtime = recordingRuntime(rgbLibWasm, (r) =>
          captured.push({ label: captureLabel, ...r })
        );
        staticRuntime = runtime;
      } else if (cfg.raw) {
        await initRgbLibWasm();
        const raw = rawAccess(rgbLibWasm);
        runtime = raw.runtime;
        rawOperations = raw.operations;
      }
      wallet = new RgbLibWeb({
        network: 'regtest',
        dataDir,
        mnemonic,
        // The stand has no VSS server: off unless the spec sets one.
        ...(cfg.vss ? { vss: cfg.vss } : { vssUrl: cfg.vssUrl ?? null }),
        ...(runtime ? { runtime } : {}),
        ...(cfg.reuseAddresses !== undefined && {
          reuseAddresses: cfg.reuseAddresses,
        }),
        ...(cfg.reuseColoredAddresses !== undefined && {
          reuseColoredAddresses: cfg.reuseColoredAddresses,
        }),
      });
      await wallet.init();
      if (cfg.unlock !== false) {
        await wallet.unlock({
          indexerUrl: cfg.indexerUrl,
          proxyEndpoint: cfg.proxyEndpoint,
          ...(cfg.evmRpcUrls && { evmRpcUrls: cfg.evmRpcUrls }),
          ...(cfg.evmMintLockBlocks && {
            evmMintLockBlocks: cfg.evmMintLockBlocks,
          }),
        });
      }
      statusEl.textContent = `wallet booted (${dataDir})`;
      return { mnemonic, dataDir };
    }),

  /**
   * The README quick start: keys from the package, one create() call, the
   * engine used directly. cfg: { indexerUrl, proxyEndpoint, mnemonic?, dataDir?,
   * reuseAddresses? }; on
   * regtest the connection settings must be in the config (no defaults).
   */
  start: (cfgJson) =>
    run(async () => {
      const cfg = JSON.parse(cfgJson);
      const keys = cfg.mnemonic
        ? { mnemonic: cfg.mnemonic }
        : await generateKeysFromPackage('regtest');
      // No dataDir unless the spec passes one: the default config, as in an app.
      wallet = await RgbLibWeb.create({
        network: 'regtest',
        mnemonic: keys.mnemonic,
        ...(cfg.dataDir ? { dataDir: cfg.dataDir } : {}),
        indexerUrl: cfg.indexerUrl,
        proxyEndpoint: cfg.proxyEndpoint,
        vssUrl: cfg.vssUrl ?? null,
        ...(cfg.reuseAddresses !== undefined && {
          reuseAddresses: cfg.reuseAddresses,
        }),
      });
      statusEl.textContent = 'wallet started';
      return { mnemonic: keys.mnemonic, keys };
    }),

  label: (name) => {
    captureLabel = name;
  },
  takeCapture: () => JSON.stringify(captured.splice(0)),

  call: (method, argsJson) =>
    run(async () => {
      // `beginEnd.burnBegin` calls a method of a carrier.
      const path = method.split('.');
      const name = path.pop();
      const target = path.reduce((owner, key) => owner?.[key], live());
      const fn = target?.[name];
      if (typeof fn !== 'function') {
        throw new Error(`harness.call: ${method} is not a wallet method`);
      }
      return await fn.apply(target, dec(argsJson));
    }),

  callStatic: (method, argsJson) =>
    run(async () => {
      const fn = RgbLibWeb[method];
      if (typeof fn !== 'function')
        throw new Error(`harness.callStatic: ${method} is not a static method`);
      const args = dec(argsJson);
      if (staticRuntime) {
        const last = args.length - 1;
        args[last] = { ...(args[last] ?? {}), runtime: staticRuntime };
      }
      return await fn.apply(RgbLibWeb, args);
    }),

  raw: (operation, paramsJson) =>
    run(async () => {
      const fn = rawOperations?.[operation];
      if (!fn) throw new Error(`harness.raw: ${operation} needs boot({ raw })`);
      return await fn(JSON.parse(paramsJson));
    }),

  get: (property) => run(() => live()[property]),
};

window.harness.ready = true;
statusEl.textContent = 'harness ready';
