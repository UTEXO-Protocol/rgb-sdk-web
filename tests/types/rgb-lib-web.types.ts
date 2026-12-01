// Type tests: checked by `npm run typecheck`, never run.
import type * as RgbLibWasm from '@utexo/rgb-lib-wasm';
import type { SharedWalletApi } from '@utexo/rgb-sdk-core';
import { RgbLibWeb, generateKeys } from '../../src/index.js';
import type {
  RgbLibWasmRuntime,
  RgbLibWebUnlockParams,
} from '../../src/index.js';

// The real module matches the shape the adapter calls.
declare const runtime: typeof RgbLibWasm;
const asRuntime: RgbLibWasmRuntime = runtime;

const engine = new RgbLibWeb({
  network: 'utexo',
  mnemonic: 'mnemonic',
  runtime: asRuntime,
});
// The engine implements the core contract.
const shared: SharedWalletApi<RgbLibWebUnlockParams | undefined> = engine;
void shared.unlock({ indexerUrl: 'https://esplora.example' });

// create() returns the opened engine.
const created: Promise<RgbLibWeb> = RgbLibWeb.create({
  network: 'testnet',
  mnemonic: 'mnemonic',
  // @ts-expect-error removed with @utexo/rgb-lib-wasm 1.0.0-beta.7
  reuseAddresses: true,
});
void created;

// generateKeys needs no WASM and feeds the config.
void generateKeys('testnet').then(({ mnemonic }) =>
  RgbLibWeb.create({ network: 'testnet', mnemonic })
);

// keys takes every key form: a reader, a provider, public keys.
new RgbLibWeb({ network: 'testnet', keys: () => 'mnemonic' });
new RgbLibWeb({ network: 'signet_custom', keys: () => 'mnemonic' });
new RgbLibWeb({ network: 'testnet', keys: { getMnemonic: async () => null } });
new RgbLibWeb({
  network: 'testnet',
  keys: {
    accountXpubVanilla: 'tpub',
    accountXpubColored: 'tpub',
    masterFingerprint: 'a1b2c3d4',
  },
});

// @ts-expect-error watch-only keys need all three public keys
new RgbLibWeb({ network: 'regtest', keys: { accountXpubVanilla: 'tpub' } });

// @ts-expect-error mnemonic and keys together
new RgbLibWeb({ network: 'regtest', mnemonic: 'm', keys: 'm' });

// @ts-expect-error keys are required
new RgbLibWeb({ network: 'regtest' });

// wasmUrl takes a string or a URL.
new RgbLibWeb({ network: 'testnet', mnemonic: 'm', wasmUrl: '/rgb.wasm' });
new RgbLibWeb({
  network: 'testnet',
  mnemonic: 'm',
  wasmUrl: new URL('https://cdn.example/rgb.wasm'),
});
// @ts-expect-error wasmUrl is a string or a URL
new RgbLibWeb({ network: 'testnet', mnemonic: 'm', wasmUrl: 42 });

// runtime and wasmUrl exclude each other: wasmUrl is only for the built-in loader.
const both = {
  network: 'testnet',
  mnemonic: 'm',
  runtime: asRuntime,
  wasmUrl: '/rgb.wasm',
} as const;
// @ts-expect-error runtime with wasmUrl
new RgbLibWeb(both);

// beta.5: the witness version, an AbortSignal on the long calls, consignments
// and the indexer check.
new RgbLibWeb({
  network: 'regtest',
  mnemonic: 'm',
  witnessVersion: 'segwit-v0',
});
// @ts-expect-error: only taproot and segwit-v0
new RgbLibWeb({ network: 'regtest', mnemonic: 'm', witnessVersion: 'legacy' });
const controller = new AbortController();
void engine.createUtxos({ feeRate: 1, signal: controller.signal });
void engine.syncWallet({ signal: controller.signal });
void engine.unlock(undefined, { signal: controller.signal });
const consignment: Promise<string> = engine.getConsignment('rgb:a', 'ab');
void consignment;
void engine
  .checkIndexerUrl('https://esplora.example')
  .then(({ indexerProtocol }) => indexerProtocol);
