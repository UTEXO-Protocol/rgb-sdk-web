# @utexo/rgb-sdk-web

> [!NOTE]
> This is a beta. The API may change between beta releases; read
> [CHANGELOG.md](CHANGELOG.md) before upgrading.

`RgbLibWeb` is an RGB on-chain (`RGB_L1`) wallet that runs in the browser, over
[`@utexo/rgb-lib-wasm`](https://www.npmjs.com/package/@utexo/rgb-lib-wasm). It
holds bitcoin and RGB assets, creates invoices, sends and receives assets, and
keeps its state in IndexedDB. Use it on its own, or wrap it in `UTEXOWallet` from
[`@utexo/rgb-sdk`](https://github.com/UTEXO-Protocol/rgb-sdk) to get the same API
as on React Native.

This package has no Lightning.

## Requirements

- A modern browser with WebAssembly and IndexedDB.
- An ESM bundler. The package is ESM only.
- An Esplora (HTTP) indexer and an RGB proxy. Electrum indexers do not work in
  the browser; see [Configuration](#configuration) for the network defaults.

## Installation

```bash
npm install @utexo/rgb-sdk-web @utexo/rgb-sdk-core@1.0.0-beta.14
```

## Bundler setup

`@utexo/rgb-lib-wasm` fetches its `.wasm` file from
`new URL('rgb_lib_wasm_bindings_bg.wasm', import.meta.url)`. The bundler must
copy that file next to the bundled JS, or the app sets `wasmUrl`.

- **Vite** (checked with 6.4.3, dev and production, no WASM plugin): exclude the
  packages from dependency pre-bundling in dev, so `import.meta.url` keeps
  pointing at the package files. A production build emits the `.wasm` as a
  hashed asset by itself.

  ```ts
  // vite.config.ts
  export default defineConfig({
    optimizeDeps: { exclude: ['@utexo/rgb-sdk-web', '@utexo/rgb-lib-wasm'] },
  });
  ```

- **esbuild:** copy the file next to the bundle.

## Quick start

```ts
import { RgbLibWeb, generateKeys } from '@utexo/rgb-sdk-web';

// 1. Create keys once and store the mnemonic safely.
const { mnemonic } = await generateKeys('utexo');

// 2. Open the wallet. Its state is saved in IndexedDB under `dataDir`.
const wallet = await RgbLibWeb.create({
  network: 'utexo',
  mnemonic,
  dataDir: 'my-app',
});

// 3. Use it. The first call that needs the network connects by itself.
const address = await wallet.getAddress();
const balance = await wallet.getBtcBalance();

// 4. Close it.
await wallet.destroy();
```

`create()` loads the WASM (once per page), opens the wallet and returns it.
To open the same wallet later, call `create()` again with the same mnemonic,
`network` and `dataDir`.

The mnemonic restores the keys and bitcoin. RGB assets also need a backup of
the wallet state: see [Backup and restore](#backup-and-restore).

## Fund the wallet

Every transfer pays a Bitcoin fee, and RGB assets live on UTXOs of the wallet.
Send some BTC to `getAddress()` first and wait for it to confirm.

`getBtcBalance()` returns two balances: `vanilla` (plain BTC, for fees) and
`colored` (UTXOs that can hold RGB assets).

## Receive RGB assets

Create an invoice and give `invoice` to the sender:

```ts
const { invoice, recipientId } = await wallet.onchainReceive({
  assetId, // omit to accept any asset
  amount: 100, // omit to accept any amount
  minConfirmations: 1,
  durationSeconds: 86_400,
});
```

- **Witness invoice** (the default): the asset arrives on a new output of the
  sender's transaction. The wallet needs no free UTXOs; the sender pays that
  output's sats with `witnessData`.
- **Blinded invoice** (`witness: false`): the asset arrives on a UTXO this
  wallet already has. Create a few first with `createUtxos()`.

`witnessReceive()` and `blindReceive()` are shortcuts for the two kinds.

- `expirationTimestamp` (Unix seconds) sets an absolute expiry instead of
  `durationSeconds` (default one day from now); `durationSeconds` is then
  ignored. rgb-lib takes from now to ten years ahead; a past expiry is
  `INVALID_PARAMS` (core `validateReceiveExpiration`).
- `transportEndpoints` names the proxy the invoice gives the sender, e.g.
  `['rpcs://proxy.example.com/json-rpc']`; default: the wallet's
  `proxyEndpoint`. rgb-lib takes at most one endpoint (core
  `validateTransportEndpoints`); for an invoice with none, pass
  `outOfBand: true` (see [Engine-only methods](#engine-only-methods)).

## Send RGB assets

```ts
const { txid } = await wallet.onchainSend({
  invoice,
  amount: 100,
  feeRate: 2,
  minConfirmations: 1,
  witnessData: { amountSat: 1000 }, // only for a witness invoice
});
```

As in rgb-lib, `amount` is sent as given, also when the invoice names another
amount: leave it out to pay the invoice's. The invoice and its recipient stay
as they are. The receiver decides whether it takes another amount: an invoice
made with `receiveAmountPolicy: 'Exact'` refuses it, and one with `'AtLeast'`
a lower one. A refused transfer becomes `Failed` on `refresh()`; the SDK does
not send it again at the invoice's amount. A `donation: true` send is not
checked: any amount goes through. The same holds for each recipient of
`onchainSendBatch`.

A transfer completes in steps: the receiver accepts the consignment, then the
transaction confirms. Call `refresh()` on both wallets until the transfer is
`Settled`:

```ts
await wallet.refresh();
const transfer = (await wallet.listTransfers(assetId)).find(
  (t) => t.recipientId === recipientId
);
if (transfer?.status === 'Settled') {
  // done
}
```

`refresh({ assetId, filter })` refreshes only the transfers of one asset, or
those that match a filter: `{ status, incoming: boolean }`, with any of
rgb-lib's refresh statuses: `WaitingCounterparty`, `WaitingSafeHeight`,
`WaitingBroadcast`, `WaitingConfirmations`.

A transfer that cannot complete becomes `Failed`; `failTransfers()` marks
stuck pending transfers as failed.

### Pay several invoices in one transaction

```ts
const { txid, batchTransferIdx } = await wallet.onchainSendBatch({
  recipients: [
    { invoice: invoiceA, amount: 100n },
    { invoice: invoiceB, amount: 50n },
    { invoice: invoiceC, witnessData: { amountSat: 1000 } }, // amount in the invoice
  ],
  feeRate: 2,
});
```

- One Bitcoin transaction pays every recipient; recipients of the same asset
  go into one entry of rgb-lib's recipient map. Each recipient follows
  `onchainSend`'s rules, a UDA from a blank invoice included.
- An empty list, a recipient that appears twice, or an asset that neither the
  invoice nor `assetId` names is `INVALID_PARAMS`, checked before any network
  call (`assetId: null` is the same as leaving it out). An invoice with no
  transport endpoint is `UNSUPPORTED_CAPABILITY`: pay it on its own with
  `onchainSend({ outOfBand: true })`.
- `expirationTimestamp` sets the transfers' expiry; by default they expire
  10 minutes before the earliest invoice does, or in one hour. rgb-lib's
  bounds, checked before any network call (core `validateSendExpiration`):
  at least 5 minutes and at most ten years from now, and, unless a
  `donation`, at least 10 minutes before the earliest invoice expiry. An
  invoice that expires within 15 minutes is refused.
- `beginEnd.onchainSendBatchBegin(params)` resolves with
  `{ psbt, batchTransferIdx }` and reserves the inputs; finish with
  `beginEnd.onchainSendEnd({ signedPsbt })`, or release them with
  `failTransfers({ batchTransferIdx })`.

## Send Bitcoin

```ts
const txid = await wallet.sendBtc({ address, amount: 10_000, feeRate: 2 });
```

## Create UTXOs and issue an asset

```ts
await wallet.createUtxos({ num: 5, feeRate: 2 });
// after the UTXO transaction confirms:
const asset = await wallet.issueAssetNia({
  ticker: 'DEMO',
  name: 'Demo Asset',
  precision: 2,
  amounts: [100_000],
});
```

- `amount` and `amounts` are in the asset's smallest units. With
  `precision: 2`, `100_000` is 1000.00 of the asset.
- RGB amounts are u64, exact at any size: every RGB amount the wallet returns
  (balances, supplies, transfer and assignment amounts) is a `bigint`, and
  inputs take a safe-integer `number`, a `bigint` or a decimal string
  (`'18446744073709551615'`). Anything else, or a value above u64::MAX, is
  `INVALID_AMOUNT` before any call; so is an issuance whose total (with the
  inflation amounts) is above u64::MAX. BTC amounts in sats stay `number`.
  `JSON.stringify` throws on a `bigint`: convert with `String()` first.
- `feeRate` is in sat/vB.
- `issueAssetIfa()` issues an inflatable asset, and `inflate()` issues more of
  it. `linkRight: true` issues a link right with it, `linkedFromContract`
  names the contract it is linked from, and `skipContractChecks: true` skips
  rgb-lib's checks of that contract (only for one the wallet does not know).
  Mainnet needs `allowRecklessSchemas` for IFA.
- The IFA and BFA `ticker` is optional: leave it out or pass `null` to issue
  without one; `listAssets()` and the issue result then give `ticker: null`
  (`getAssetMetadata()` gives `ticker: null` too). A given ticker has 1 to 16
  Unicode characters in any case, else `INVALID_PARAMS`. NIA and UDA keep
  their rules (a ticker is required).
- The one-step `createUtxos`, `sendBtc`, `onchainSend`, `onchainSendBatch`,
  `inflate`, `burn`, `link` and `drainTo` begin, sign and end in one
  rgb-lib-wasm call. If signing or the end fails, the wallet is restored and
  nothing stays reserved. That restore also covers a failure after the
  broadcast (an answer lost after the indexer accepted the transaction, or a
  failed save): the transaction is then on the chain but unknown to the
  wallet, a retry can make a second transaction, and for `inflate`, `burn`,
  `link` and a send with change the wallet does not record the RGB change
  of that transaction. The call gives no txid for such a failure: call
  `syncWallet()`, then look in `listTransactions()` before you retry. Where
  this matters, use the `beginEnd` flow (see below): it keeps the signed
  PSBT, and its end can be called again with it.

## Burn an asset

```ts
const { txid } = await wallet.burn({
  assetId: asset.assetId,
  amount: 500n, // smallest units: a number, bigint or decimal string
  feeRate: 2,
  minConfirmations: 1,
  // burnRecipient: optional 32-byte commitment as 64 hex characters
});
```

- `getBfaCapabilities()` says what works now: everything is `false` on a
  destroyed wallet and on a mainnet wallet without `allowRecklessSchemas`, and
  `burn` is `false` on a watch-only wallet.
- `getConsignment(assetId, txid)` returns the consignment of the transfer of
  `assetId` in `txid` as base64, as on React Native: the one sent for a send,
  burn or mint, the received and validated one for a receive. For a burn it
  proves the burn with its history. A transfer without one is
  `CONSIGNMENT_NOT_FOUND`, as is a send ended or a receive settled before
  1.0.0-beta.16 (the earlier runtime did not keep those), and so is a `txid`
  whose transfers of `assetId` carry different consignments. `consignment` is
  `true` while the wallet is open.

```ts
const proof = await wallet.getConsignment(asset.assetId, txid);
```

### Approve a burn before it is sent

```ts
const begun = await wallet.beginEnd.burnBegin({
  assetId: asset.assetId,
  amount: 500n,
  feeRate: 2,
  minConfirmations: 1,
});
// Show begun.psbt, begun.txid and begun.fee (sat), then ask for approval.

const signedPsbt = await wallet.psbt.signPsbt(begun.psbt);
await saveDurably(begun.txid, signedPsbt); // your storage, before submitting
const { txid } = await wallet.beginEnd.burnEnd({ signedPsbt });
```

- `burnBegin` reserves the inputs. If the user declines, release them with
  `failTransfers({ batchTransferIdx: begun.batchTransferIdx })`.
- After an interruption, call `burnEnd` again with the saved `signedPsbt`. It
  resolves with the result if the burn was already submitted.
- The wallet cannot return a PSBT later, so keeping the signed one is up to
  your app. A watch-only wallet has no `wallet.psbt`: sign elsewhere.
- RGB sends work the same way with `onchainSendBegin`, which resolves with
  `{ psbt, batchTransferIdx }` (release a declined send with
  `failTransfers({ batchTransferIdx })`), and `onchainSendEnd`; fee details
  for any PSBT come from `wallet.psbt.estimateFee(psbt)`. One
  exception: if an end could not post the consignment after the signed TX
  was registered, the sender proxy revokes the TX and the send can never
  complete. The next `onchainSendEnd` with that PSBT rejects with
  `SEND_CANCELLED` and releases the inputs `onchainSendBegin` reserved (its
  message says if you must call `failTransfers` yourself). Do not retry the
  end: begin a new send.

### Cancel a prepared BTC transaction

`sendBtcBegin` and `createUtxosBegin` reserve their BTC inputs until their end,
also after a page reload. `failTransfers` does not release them. The one-step
`sendBtc` and `createUtxos` leave nothing reserved if they fail. If the user
declines a prepared transaction, use `abortPendingVanillaTx`:

```ts
import { getPsbtTxid } from '@utexo/rgb-sdk-core';

const psbt = await wallet.beginEnd.sendBtcBegin({ address, amount, feeRate });
const txid = getPsbtTxid(psbt); // keep it with this review
// If declined before signing:
await wallet.beginEnd.abortPendingVanillaTx(txid);
```

- `listPendingVanillaTxs()` returns the `txid` and `type` of every such
  operation. Both methods work offline.
- Abort resolves once the change is saved. If the save fails, call it again.
- Aborting does not invalidate a signed PSBT: anyone who has it can still
  broadcast it. Abort only if the PSBT was never signed, or every signed copy
  is gone.
- If an end fails with an unclear result, do not abort: the transaction may be
  on the network. Call the end again with the same signed PSBT, or check the
  transaction's status.
- Do not abort everything on startup: another review may still be open.

## Empty the wallet

`drainTo` is rgb-lib's: it spends **every** UTXO of the wallet, the colored
ones too, to one address. **It destroys every RGB asset of the wallet** for
good, so it needs `destroyAssets: true`; without it the call rejects with
`INVALID_PARAMS` before anything else. To move BTC only, use `sendBtc`.

```ts
const txid = await wallet.drainTo({
  address,
  feeRate: 2,
  destroyAssets: true, // the wallet's RGB assets are lost
});
```

- `beginEnd.drainToBegin(params)` returns the unsigned PSBT and reserves the
  inputs (a watch-only wallet can call it); `beginEnd.drainToEnd({ signedPsbt })`
  broadcasts it and resolves with the txid. Release a declined drain with
  `abortPendingVanillaTx(getPsbtTxid(psbt))`.
- `deleteTransfers({ batchTransferIdx?, noAssetOnly? })` removes failed
  transfers from the wallet; it resolves `true` when it deleted any.

## Check a received BFA mint

Before a bridge user pays the EVM lock of a mint, the receiving wallet can
check what the lock has to match:

```ts
const mint = await wallet.getReceivedMint(recipientId, {
  refreshIncoming: true, // refresh incoming transfers first
});
// undefined while no checked mint is ready; otherwise
// { assetId, opid, lockId, amount, beforeBlock, evmChainId, bridgeContract }
```

- `recipientId` is the one from the wallet's own `witnessReceive()` or
  `blindReceive()`.
- `amount` is a `bigint`; the EVM fields (`beforeBlock`, `evmChainId`) are
  decimal strings, parse them with `BigInt`.
- `refreshIncoming` refreshes pending incoming transfers only, not sends.
- `assetId` is read from the consignment the runtime checked, as on React
  Native, so an invoice without an asset works too. The mint's `opid` must be
  in that consignment; otherwise, or when the receive has no single
  consignment, the call rejects with `CONSIGNMENT_NOT_FOUND`.

## Inspect a consignment

Inspection needs no wallet, keys or network. Pass the consignment bytes or the
base64 string `getConsignment()` returns.

```ts
const consignment = await wallet.getConsignment(assetId, txid);

const inspection = await RgbLibWeb.inspectConsignment(consignment);
// { consignmentId, assetId, assetSchema, isTransfer, genesis, witnesses }
```

- `inspectConsignment` reads what the consignment holds; it does not validate
  it. `bundleFilter` picks the bundles: `'terminals'` (default), `'all'` or
  `{ witness: txid }`.
- `validateConsignmentOffchain` rejects with `UNSUPPORTED_CAPABILITY` since
  `@utexo/rgb-lib-wasm` 1.0.0-beta.8, which removed the offchain validator;
  use `validateConsignment`.
- RGB amounts are `bigint`, as elsewhere: assignment amounts, the genesis
  `issuedSupply` and `maxSupply`, and the amount entries of `globals` and
  `metadata` (`IssuedSupply`, `BurnedAsset`, `BurnedInflation`,
  `AllowedInflation`). The other 64-bit integers (blinding, EVM chain IDs,
  the EVM block `BeforeBlock`) are decimal strings.
- Pass `{ runtime }` or `{ wasmUrl }` to load the runtime from elsewhere, as
  in the wallet config.

## Validate a consignment

Validation needs no wallet or keys, but an Esplora indexer: it resolves the
witness transactions on chain, BFA mints through EVM RPC, and the asset's
reject list.

```ts
const result = await RgbLibWeb.validateConsignment(consignment, {
  network: 'regtest',
  indexerUrl: 'http://127.0.0.1:8094/regtest/api', // default: the network's
  expectedAssetId: assetId, // optional
  inspect: 'terminals', // optional: the result then has `inspection`
});
if (result.valid) {
  // { consignmentId, assetId, assetSchema, isTransfer, witnesses, warnings }
} else {
  // { error: 'invalid' | 'rejected' | 'mint_unconfirmed'
  //        | 'asset_mismatch' | 'txid_not_found', details }
}
```

- `indexerUrl` defaults to the network's Esplora server. Supply an Esplora
  URL on `regtest` and `signet_custom`.
- `txid` takes a witness that may not be broadcast yet from the consignment
  (its status is `tentative`, `fromConsignment: true`).
- `minConfirmations` (0 to 255) adds an `unsafeHistory` warning for
  witnesses mined fewer blocks deep, or not mined, and sets `safeHeight`.
- `evmRpcUrls` maps EVM chain IDs (decimal) to JSON-RPC URLs, for BFA mints.
- Witness statuses: `mined` (`height`, `timestamp`, `blockHash` when
  known), `tentative`, `ignored`, `archived`. Warnings: `unsafeHistory`,
  `invalidSpvProof`, `other`.
- A consignment that is not valid, or not for `expectedAssetId`, or without
  the `txid` witness resolves with `valid: false`. Bad arguments and bytes
  that are no consignment reject with `INVALID_PARAMS` (or `INVALID_CONFIG`),
  an indexer that does not answer with `INVALID_PARAMS`, other network or
  EVM failures with `NATIVE_ERROR`, and `signal` with `ABORTED`.
- Pass `{ runtime }` or `{ wasmUrl }` as for `inspectConsignment`.

## Read balances and history

```ts
const btc = await wallet.getBtcBalance();
const { nia, ifa, uda, cfa } = await wallet.listAssets();
const balance = await wallet.getAssetBalance(assetId); // settled, future, spendable: bigint
const transfers = await wallet.listTransfers(assetId);
const transactions = await wallet.listTransactions();
```

These calls work offline: `getAddress()`, `listAssets()`, `getAssetBalance()`
and `listTransfers()`. `getBtcBalance()`, `listUnspents()` and
`listTransactions()` sync with the indexer first, unless you pass
`{ skipSync: true }`. `refresh()` always needs the network.

## Backup and restore

The mnemonic is not enough to restore RGB assets: the wallet's contracts and
transfer history live only in its state. Keep a backup of that state.

- **VSS (cloud) backup is on by default.** After each change (send, receive,
  issue, refresh…) the wallet uploads a backup to the UTEXO VSS server. A
  failed upload is logged and does not fail the change, so a completed
  transfer does not mean a completed backup: call `backupToVss()` to upload
  now and get an error if it fails. Pass `vssUrl: null` to turn VSS off. On
  regtest and signet_custom it is off unless you set `vssUrl` or `vss`.
- The default server is UTEXO's dev server,
  `https://dev.vss-server.mint.utexo.com/vss` (`DEFAULT_VSS_SERVER_URL`), on
  `mainnet` too, until there is a production one. Do not keep your only
  backup there; set `vssUrl` for another server.
- The VSS signing key comes from the BIP-39 seed of the mnemonic, as in
  wdk-wallet-rgb: `HMAC-SHA256("utexo-vss-signing-key-v1", seed)`. Each
  network and witness version has its own store. **Earlier wallets and
  backups are not read**: neither rgb-lib-wasm 1.0.0-beta.7 data nor VSS
  backups made with the key from the phrase. Make a new backup after
  upgrading; see [docs/backup.md](docs/backup.md#vss-backup).
- **Restore before the first connection.** `restoreFromVss()` runs only after `init()` and before the wallet connects.
  **On a new device, restore first**: create the wallet, `init()`, then
  `restoreFromVss()`, and only then `unlock()`. A wallet that connects
  empty and finds a backup it did not restore holds its automatic uploads.
- `getVssBackupInfo()` returns `backupExists`, `serverVersion`,
  `knownVersion`, `backupRequired` and `lastBackupError`. `knownVersion` is
  the server version this wallet last uploaded or restored. It is
  null if the version changes during restore or cannot be read.
  `backupRequired` is true when the wallet changed since its last upload
  (also when `exportBackup()` took the change over), when the server has no
  copy, or when it holds another version than `knownVersion`. These and `lastBackupError` are kept in
  IndexedDB and survive a reload.
- `getAddress()` changes the wallet state in rgb-lib, even when it returns
  the same address: afterwards `backupRequired` is true, and the next upload
  sends a new backup.

```ts
const wallet = new RgbLibWeb({
  network: 'utexo',
  mnemonic,
  dataDir: 'my-app',
});
await wallet.init(); // opened from IndexedDB, not online yet
await wallet.restoreFromVss(); // the VSS backup of this mnemonic
await wallet.unlock(); // online
```

- **Byte backup**: `exportBackup()` gives encrypted bytes the app stores;
  the static `RgbLibWeb.restoreBackup()` restores them before `create()`,
  with the config `create()` gets. A backup of another wallet (fingerprint,
  network, witness version) or a wrong password is `INVALID_PARAMS`; a
  wallet already saved there needs `overwrite: true`. A restored wallet
  does not replace a newer VSS backup: its uploads conflict until
  `restoreFromVss()`. See [backup details](docs/backup.md#byte-backup).

```ts
const bytes = await wallet.exportBackup({ password }); // Uint8Array
await wallet.destroy();

// Later, on any device: restore, then open.
const config = { network: 'utexo', mnemonic, dataDir: 'my-app' } as const;
await RgbLibWeb.restoreBackup({ bytes, password }, config);
const restored = await RgbLibWeb.create(config);
```

### VSS limitations of this engine

These come from `@utexo/rgb-lib-wasm`, which does the uploads, and are not
fixed in this SDK:

- **A lost response can leave a lasting conflict.** If an upload reaches the
  server but its response is lost (a network drop, a closed tab), the wallet
  does not know the new server version. Its next uploads fail with
  `VSS version conflict`, against its own copy. There is no
  `backupToVss({ replaceVersion })` to overwrite that version: the only way
  out is `restoreFromVss({ overwrite: true })` (destroy, create again,
  restore before `unlock()`), which takes the server copy. Check
  `getVssBackupInfo()`: `serverVersion !== knownVersion` after your own
  upload points to this case.
- **`getVssBackupInfo()` downloads the whole backup** to read its version.
  Do not poll it.
- `restoreFromVss({ overwrite: true })` replaces the local state and does
  not keep the old one. Call `exportBackup()` first if you may need it.

## Configuration

One object for `RgbLibWeb.create(config)` and `new RgbLibWeb(config)`:

| Field                                              | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `network`                                          | `mainnet`, `testnet`, `testnet4`, `signet`, `signet_custom`, `regtest` or `utexo`                                                                                                                                                                                                                                                                                                                                                                               |
| `mnemonic`                                         | the wallet mnemonic; or use `keys`                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `keys`                                             | a function or `{ getMnemonic }` that returns the mnemonic on `init()`, optionally with public keys that must match; or public keys alone for a watch-only wallet                                                                                                                                                                                                                                                                                                |
| `witnessVersion`                                   | `'taproot'` (default) or `'segwit-v0'`: the script type of the wallet's keys, as on React Native. It changes the keys and the wallet ID                                                                                                                                                                                                                                                                                                                         |
| `dataDir`                                          | IndexedDB key prefix. Default `':memory:'`, which is a prefix too: the state is still saved to IndexedDB and restored with the same keys                                                                                                                                                                                                                                                                                                                        |
| `allowRecklessSchemas`                             | rgb-lib's flag, default `false`. On mainnet rgb-lib opens IFA and BFA only with it; without it a mainnet wallet has NIA, UDA and CFA and the IFA and BFA calls reject with `UNSUPPORTED_CAPABILITY`. Other networks always have every schema                                                                                                                                                                                                                    |
| `reuseAddresses`                                   | `true` makes `getAddress()` always return the first vanilla address and sends the bitcoin change to it, so **all the wallet's bitcoin activity is linkable on-chain**; `false` gives a new address each time. Fixed when the wallet is created. Left out: the value stored in the wallet or the backup being restored, `false` for a new wallet (as in rgb-lib-wasm and on React Native). Given: another value than the stored one is `WALLET_SETTING_MISMATCH` |
| `reuseColoredAddresses`                            | engine-only, default `false`: reuse the first colored address for the `createUtxos` UTXOs and the change of RGB operations, so **those outputs are linkable on-chain** (an inflation's new supply and a witness receive without an address still get new addresses). Fixed when the wallet is created, as `reuseAddresses`                                                                                                                                      |
| `maxAllocationsPerUtxo`                            | default 5                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `indexerUrl` / `indexer`                           | Esplora server; default per network                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `proxyEndpoint`                                    | RGB proxy; default per network                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `evmRpcUrls`, `evmMintLockBlocks`, `proxyAuthKeys` | BFA mint locks and proxy auth                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `wasmUrl`                                          | where to load `rgb_lib_wasm_bindings_bg.wasm` from; default next to the module's JS                                                                                                                                                                                                                                                                                                                                                                             |
| `runtime`                                          | an initialized `@utexo/rgb-lib-wasm` module, or a test double; not with `wasmUrl`                                                                                                                                                                                                                                                                                                                                                                               |
| `vssUrl`                                           | VSS backup server; default UTEXO's dev server (on regtest and signet_custom: off), `null` turns VSS off                                                                                                                                                                                                                                                                                                                                                         |
| `vss`                                              | an explicit VSS identity `{ serverUrl, storeId, signingKey }` instead of the derived one; not with `vssUrl`                                                                                                                                                                                                                                                                                                                                                     |

Pass exactly one of `mnemonic` and `keys`, and at most one of `runtime` and
`wasmUrl`.

Network defaults:

| Network               | Enough to set `network` alone?                                              |
| --------------------- | --------------------------------------------------------------------------- |
| `mainnet`, `utexo`    | Yes: UTEXO Esplora and proxy                                                |
| `testnet`, `testnet4` | Yes: UTEXO Esplora and proxy                                                |
| `signet`              | Yes: UTEXO sandbox Esplora and proxy                                        |
| `regtest`             | No: set `indexerUrl` and `proxyEndpoint` to your local stand                |
| `signet_custom`       | No: set `indexerUrl` (Esplora) and `proxyEndpoint` to your signet's servers |

`signet_custom` is a signet with its own challenge (rgb-lib's `SignetCustom`).
Keys and addresses are the same as on `signet`, but its RGB invoices and assets
are separate from those of `signet` and `utexo`. There is no challenge setting,
and every signet has the same genesis block, so rgb-lib cannot tell one custom
signet from another, and `checkIndexerUrl()` accepts any signet server: check
the URL. Wallets with the same keys on two custom signets need separate
`dataDir`s and, with VSS, separate stores: pass a different `vss.storeId` for
each.

`unlock(params)` connects with other settings than the config's.
`checkIndexerUrl(url)` checks an indexer before you use it: it resolves with
`{ indexerProtocol: 'esplora' }`, and an Electrum URL (`ssl://`, `tcp://`) is
`UNSUPPORTED_CAPABILITY` in the browser.

### Upgrading from 1.0.0-beta.21 (rgb-lib-wasm 1.0.0-beta.9)

**IFA and BFA assets of the earlier versions cannot be migrated.**
rgb-lib-wasm 1.0.0-beta.9 (RGB 0.11.2-rc.4) gives IFA and BFA new schema
ids. `listAssets()` still shows an IFA or BFA asset issued or received with
1.0.0-beta.21 or older, but it cannot move between a beta.21 and a newer
wallet in either direction (rgb-lib `UnknownRgbSchema`, `NATIVE_ERROR`, also
from `inspectFascia`), and a wallet created with beta.21 or older may not
take new IFA or BFA assets (not verified). Opening a wallet saved by beta.21
with beta.22 is not verified either. NIA, CFA and UDA assets are not affected. **Before** you
upgrade a wallet that holds IFA or BFA, send those assets to a wallet that
stays on 1.0.0-beta.21 with `@utexo/rgb-lib-wasm` pinned to `1.0.0-beta.8`
(npm `overrides`; without it, a fresh install of 1.0.0-beta.21 gets
rgb-lib-wasm 1.0.0-beta.9), and finish or fail their pending transfers.

- IFA and BFA tickers may be `null` (see above).
- The one-step operations call rgb-lib-wasm's own one-step methods (see
  above for what an unclear failure means). A custom `runtime` must have
  them.
- `createUtxosEnd`, `sendBtcEnd` and `drainToEnd` reject with
  `NATIVE_ERROR` (rgb-lib `UnknownTransfer`) and broadcast nothing for a
  PSBT whose begin was aborted with `abortPendingVanillaTx`.
- `inspectPsbt()` gives `feeSat: null` when the outputs exceed the inputs.
- The end of a begin whose transfer was failed with `failTransfers` rejects
  and broadcasts nothing (`NATIVE_ERROR`, rgb-lib `CannotEndTransfer`). An
  end of an operation that was already submitted resolves with it when the
  history shows it, now also for a send still `WaitingCounterparty`.

### Upgrading from 1.0.0-beta.20

A **new** wallet gets `reuseAddresses: false`, as in rgb-lib-wasm and on React
Native (1.0.0-beta.20 created it with `true`). The value is fixed in the
wallet and its backups, and an **existing** wallet keeps its own: with
`reuseAddresses` left out, `init()`, `RgbLibWeb.restoreBackup()` and
`restoreFromVss()` use the value stored in the wallet or the backup. So
wallets, VSS backups and backup files of 1.0.0-beta.20 open unchanged, as do
older ones and wallets moved between this engine and React Native.

Only an app that passes the option explicitly must match the stored value:
`reuseAddresses: false` on a wallet beta.20 created with its default rejects
with `WALLET_SETTING_MISMATCH` (see [Error handling](#error-handling)), before
the wallet opens or a restore replaces anything. Leave the option out, or
pass the stored value. The same holds for `reuseColoredAddresses`.

### One open wallet per browser profile

`init()` takes a [Web Lock](https://developer.mozilla.org/docs/Web/API/Web_Locks_API)
on the wallet's IndexedDB state and keeps it until `destroy()`. Opening the
same snapshot (same fingerprint and `dataDir`, even across networks) in another tab or in the
same page, rejects at once with `WALLET_STORAGE_IN_USE`, the code React Native
gives for a wallet that is already open. Destroy it there first, or use another
`dataDir`. Where the Web Locks API is missing, the wallet opens without the
lock.

### Cancel a long call

The calls that go to the network take an optional `signal` (an
`AbortSignal`): `createUtxos`, `sendBtc`, `onchainSend`, `inflate`, `burn`, the
`beginEnd` begin steps, `refresh`, `refreshWallet`, `syncWallet`,
`getReceivedMint` and `unlock(params, { signal })`. When it fires, the call
rejects with `ABORTED` and the wallet stays as before the call. A call that
already broadcast is not aborted: it resolves with its result. This option is
web only; `destroy()` still waits for the running call.

```ts
const controller = new AbortController();
setTimeout(() => controller.abort(), 30_000);
await wallet.syncWallet({ signal: controller.signal });
```

## API

| Group       | Methods                                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lifecycle   | `RgbLibWeb.create()`, `init()`, `unlock()` / `goOnline()`, `destroy()`, `isDisposed()`                                                                                                                              |
| Network     | `getNetwork()`, `getNetworkInfo()`, `getWalletIdentity()`, `estimateFeeRate()`, `checkIndexerUrl()`                                                                                                                 |
| Bitcoin     | `getAddress()`, `getBtcBalance()`, `listUnspents()`, `createUtxos()`, `sendBtc()`                                                                                                                                   |
| Assets      | `listAssets()`, `getAssetBalance()`, `getAssetMetadata()`, `issueAssetNia()`, `issueAssetIfa()`, `inflate()`                                                                                                        |
| BFA         | `burn()`, `getBfaCapabilities()`, `getConsignment()`, `getReceivedMint()`                                                                                                                                           |
| Approval    | `beginEnd` (begin/end flows, `onchainSendBatchBegin()`, `burnBegin()`, `burnEnd()`, `drainToBegin()`, `drainToEnd()`, `listPendingVanillaTxs()`, `abortPendingVanillaTx()`), `psbt` (`signPsbt()`, `estimateFee()`) |
| Invoices    | `onchainReceive()`, `witnessReceive()`, `blindReceive()`, `decodeRGBInvoice()`, `onchainSend()`, `onchainSendBatch()`                                                                                               |
| Transfers   | `listTransfers()`, `listTransactions()`, `refresh()`, `refreshWallet()`, `syncWallet()`, `failTransfers()`                                                                                                          |
| Maintenance | `drainTo()`, `deleteTransfers()`; `beginEnd.drainToBegin()`, `beginEnd.drainToEnd()`                                                                                                                                |
| Backup      | `exportBackup()`, static `RgbLibWeb.restoreBackup()`, `backupToVss()`, `restoreFromVss()`, `getVssBackupInfo()`                                                                                                     |

### Engine-only methods

`RgbLibWeb` also has rgb-lib-wasm features that React Native and WDK do not
expose. The new options of shared methods (`outOfBand`, `quota`,
`receiveAmountPolicy`, `encryption`, `address`) pass through `UTEXOWallet` (the
facade) as they are; the new methods are not on the facade: call them on
`wallet.engine` (see [With the facade](#with-the-facade)).

| Feature         | Methods and options                                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Out of band     | `onchainSend({ outOfBand: true })`, `blindReceive` / `witnessReceive({ outOfBand: true })`, `provideOutOfBandAck()`, `provideOutOfBandConsignment()` |
| Receive options | `quota`, `receiveAmountPolicy`, `encryption`, and `address` (reuse an earlier witness receive's address)                                             |
| UDA, CFA, BFA   | `issueAssetUdaFromBytes()`, `issueAssetCfaFromBytes()` (media as bytes), `issueAssetBfa()`; `listAssets()` and `onchainSend()` handle UDA and CFA    |
| Contracts       | `exportContract()`, `importContract()`                                                                                                               |
| PSBT and keys   | `inspectPsbt()`, `getDescriptors()` (**holds the account private keys** of a wallet opened from a mnemonic)                                          |
| Link            | `link()`, `linkBegin()`, `linkEnd()` (IFA and BFA)                                                                                                   |
| No wallet       | static `RgbLibWeb.checkProxyUrl()`, `RgbLibWeb.fillSpvProofs()`                                                                                      |
| Config          | `reuseColoredAddresses`                                                                                                                              |

Out of band: the receiver makes an invoice with `outOfBand: true` (no
transport endpoint), the sender pays it with `onchainSend({ outOfBand: true })`
and hands the consignment over (`getConsignment()`), the receiver passes it to
`provideOutOfBandConsignment()`, and the sender passes the receiver's recipient
ID to `provideOutOfBandAck()`, which broadcasts the TX. Without
`outOfBand: true`, paying an invoice with no endpoint rejects with
`UNSUPPORTED_CAPABILITY`.

## Error handling

Errors have a stable `code`, the `operation` and the `protocol`. Check them with
`isEngineError` from `@utexo/rgb-sdk-core`, not with `instanceof`: an error from
the WASM runtime passes through as it is.

```ts
import { isEngineError } from '@utexo/rgb-sdk-core';

try {
  await wallet.onchainSend({ invoice, amount: 100, feeRate: 2 });
} catch (error) {
  if (isEngineError(error, 'INSUFFICIENT_FUNDS')) {
    // fund the wallet or create UTXOs
  } else if (isEngineError(error)) {
    console.warn(error.code, error.operation);
  } else {
    throw error;
  }
}
```

Common codes: `INVALID_CONFIG`, `INVALID_PARAMS`, `INVALID_AMOUNT`,
`INSUFFICIENT_FUNDS`, `KEYS_UNAVAILABLE`, `CONSIGNMENT_NOT_FOUND`,
`UNSUPPORTED_CAPABILITY` (for example sending from a watch-only wallet),
`WALLET_INVALID_STATE`, `WALLET_SETTING_MISMATCH`, `WALLET_STORAGE_IN_USE`
(the wallet is open elsewhere), `ABORTED` (the call's `signal` fired),
`SEND_CANCELLED` (a send that must begin again), `NATIVE_ERROR`.

`WALLET_SETTING_MISMATCH` means an option given to `init()`,
`RgbLibWeb.restoreBackup()` or `restoreFromVss()` differs from the value the
wallet or the backup was created with. The error has `setting` (the option
name, e.g. `reuseAddresses`), `expected` (the stored value) and `provided`,
as text. Find it with core's `findWalletSettingMismatch()`, which also looks
in the `cause` chain, so the same code works with the React Native engine,
which may wrap it in a failed restore:

```ts
import { findWalletSettingMismatch } from '@utexo/rgb-sdk-core';

try {
  await wallet.init();
} catch (error) {
  const mismatch = findWalletSettingMismatch(error);
  if (mismatch?.setting === 'reuseAddresses') {
    // leave reuseAddresses out to open with the stored value
  } else {
    throw error;
  }
}
```

## With the facade

```ts
import { UTEXOWallet } from '@utexo/rgb-sdk';
import { RgbLibWeb } from '@utexo/rgb-sdk-web';

const wallet = new UTEXOWallet({
  engine: new RgbLibWeb({ network: 'utexo', mnemonic }),
});
await wallet.init();

// Shared methods and their options work on the facade:
await wallet.blindReceive({ minConfirmations: 1, outOfBand: true });
// Engine-only methods are on the engine; do not init, unlock or destroy it
// yourself, the facade owns its session:
const { contract, media } = await wallet.engine.exportContract(assetId);
```

## Examples

[`examples/`](examples/README.md) has one file per flow: a new wallet, reading a
wallet, UTXOs and issuing, a transfer.
A browser extension wallet that serves dApps through WebRGB, with this
engine behind `UTEXOWallet`, is in
[`@utexo/rgb-sdk`](https://github.com/UTEXO-Protocol/rgb-sdk/tree/main/examples/webrgb-extension).

## Development

```bash
npm install
npm test          # typecheck, lint, build, unit tests (node:test), examples
npm run test:e2e  # Playwright over the real WASM; needs the regtest stand (tests/e2e/README.md)
npm run capture:fixtures  # re-capture raw runtime values (tests/fixtures/README.md)
npm run golden:update     # rewrite the golden results after an intended change
RGB_LIB_WASM_SRC=<rgb-lib-wasm checkout> npm run errors:check  # the error table matches the Rust source
```

How the package is built: [docs/architecture.md](docs/architecture.md).

## Related packages

- [`@utexo/rgb-sdk-rn`](https://github.com/UTEXO-Protocol/rgb-sdk-rn): the
  React Native engine.
- [`@utexo/rgb-sdk`](https://github.com/UTEXO-Protocol/rgb-sdk): the
  `UTEXOWallet` facade and WebRGB.
- [`@utexo/rgb-sdk-core`](https://github.com/UTEXO-Protocol/rgb-sdk-core):
  shared types, errors, key helpers and the engine contract.
- [`@utexo/rgb-lib-wasm`](https://www.npmjs.com/package/@utexo/rgb-lib-wasm):
  the WASM runtime this engine runs on.

## License

See [LICENCE](LICENCE).
