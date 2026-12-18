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
  reuseAddresses: false,
  reuseColoredAddresses: true,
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

// Core contract v2.
const v2: '2' = engine.contractVersion;
void v2;
// RGB amounts are bigint out; sats stay number.
void engine.getAssetBalance('rgb:x').then((b) => {
  const settled: bigint = b.settled;
  return settled;
});
void engine.getBtcBalance().then((b) => {
  const sats: number = b.vanilla.settled;
  return sats;
});
// Amounts in: number, bigint or decimal string.
void engine.issueAssetNia({
  ticker: 'T',
  name: 'N',
  precision: 0,
  amounts: [1, 2n, '3'],
});
// drainTo needs destroyAssets: true.
void engine.drainTo({ address: 'a', destroyAssets: true });
// @ts-expect-error destroyAssets must be the literal true
void engine.drainTo({ address: 'a', destroyAssets: false });
// @ts-expect-error destroyAssets is required
void engine.drainTo({ address: 'a' });
void engine.beginEnd.drainToBegin({ address: 'a', destroyAssets: true });
void engine.beginEnd.drainToEnd({ signedPsbt: 'p' });
void engine.deleteTransfers({ batchTransferIdx: 1 });
// Batch send: begin, then the one end.
void engine.onchainSendBatch({
  recipients: [{ invoice: 'rgb:a', amount: 1n }, { invoice: 'rgb:b' }],
  feeRate: 2,
});
void engine.beginEnd
  .onchainSendBatchBegin({ recipients: [{ invoice: 'rgb:a' }] })
  .then(async ({ psbt, batchTransferIdx }) => {
    // Abandoned: release it by its index; else end it.
    if (psbt === '') await engine.failTransfers({ batchTransferIdx });
    else await engine.beginEnd.onchainSendEnd({ signedPsbt: psbt });
  });
// refresh filters.
void engine.refresh({
  assetId: 'rgb:x',
  filter: [{ status: 'WaitingCounterparty', incoming: true }],
});
// @ts-expect-error a refresh filter status core does not allow
void engine.refresh({ filter: [{ status: 'Settled', incoming: true }] });
// The engine-only drain and delete names are gone.
// @ts-expect-error removed in favour of drainTo
void engine.drainWalletTo;
// @ts-expect-error removed in favour of deleteTransfers
void engine.deleteFailedTransfers;
