# RgbLibWeb e2e suite

Browser tests for `@utexo/rgb-sdk-web` (`RgbLibWeb`) over the real
`@utexo/rgb-lib-wasm`, against a local regtest stand. The unit suite (`npm test`)
checks the adapter against a fake runtime; this suite checks the values a real
wallet returns, field by field. It is ported from rgb-sdk-web `tests/e2e`
(specs a, b, c) without Lightning.

## Running

1. Start the stand:
   bitcoind, esplora, **RGB proxy 0.4.0 or newer** and the regtest helper from
   `tests/docker-compose.ci.yml` of the rgb-lib-wasm repository, then mine 111 blocks.
2. Run:

   ```bash
   npm run test:e2e
   ```

   This builds `dist/`, bundles the harness page with esbuild and serves it on port
   5180, then runs Playwright in headless Chromium. `RGB_E2E_QUIET=1` hides the
   `report()` output.

The global setup checks the stand first. It fails at once when the helper or
esplora is down, or when the proxy speaks a protocol other than 1.0.

Environment overrides: `RGB_E2E_INDEXER` (default `http://127.0.0.1:8094/regtest/api`),
`RGB_E2E_PROXY` (`rpc://127.0.0.1:3002/json-rpc`), `RGB_E2E_HELPER`
(`http://127.0.0.1:8080`), `RGB_E2E_PORT` (`5180`), `RGB_E2E_VSS_PORT`
(`8181`), `RGB_E2E_EVM` (`http://127.0.0.1:8545`).

**VSS (optional, spec `g-vss`).** A local lightningdevkit/vss-server with
sigs auth: the `vss` profile of the rgb-lightning-node compose file (image
`vss-server:sigs-auth`, with its Postgres). On this machine the containers
already exist:

```bash
docker start rgb-lightning-node-8777d71-vss-postgres-1 rgb-lightning-node-8777d71-vss-server-1
```

The server sends no CORS headers, so `serve.mjs` proxies `/vss/*` to
`127.0.0.1:$RGB_E2E_VSS_PORT` and the page uses `http://127.0.0.1:5180/vss`.
Without the server the spec is skipped.

**EVM (optional, the mint in `i-raw-amounts`).** The `anvil` service of the same
compose file (chain 31337). Each run puts its own test bridge there
(`evm.mjs`). Without anvil the mint test is skipped.

## How it works

- `harness/main.mjs` is the page. It imports the built engine from `dist/` and
  exposes `window.harness` with `boot` / `call` / `get`. Results cross the page
  boundary as JSON `{ ok, value | error }`, and errors keep `code` and `operation`.
  Bytes cross as `{ $bytes: [...] }`. The page sets the
  core logger to `WARN`.
- `client.mjs` drives the page from the specs: `bootWallet`, `wcall`, `wcallError`,
  `fundAndCreateUtxos`, and `settle` (mine and refresh until a condition holds).
- `stand.mjs` funds and mines through the regtest helper from Node, and waits until
  esplora has indexed each block.
- `harness/raw.mjs` runs operations that the public API does not have (a send to
  several recipients, a BFA issue, a mint) on the engine's own WASM wallet, after
  `bootWallet(page, { raw: true })`. The specs call them with `rawCall`.
- `after-restore.mjs` has the operations that `g-vss` runs on a
  restored wallet.
- Two wallets run in two browser contexts, so each has its own IndexedDB.

## Scenarios

| Spec            | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `a-lifecycle`   | init → unlock → network info → identity (stable per mnemonic) → capabilities → destroy → `WALLET_DISPOSED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `b-onchain`     | address → funding → balance (incl. `skipSync`) → createUtxos → listUnspents with parsed outpoints → listTransactions; sendBtc between two wallets; estimateFeeRate on regtest                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `c-assets`      | NIA: issue, listAssets (with filter), balance, `ASSET_NOT_FOUND`, onchainReceive witness and blinded, decode, listTransfers, failTransfers. IFA: issue, listAssets (a `test.fixme` in rgb-sdk-web), inflate, inflation beyond the rights. Issuing with no UTXOs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `d-transfers`   | onchainSend to blinded, witness and donation invoices between two wallets, each settled on both sides; a named invoice after the first transfer; rejections for a blank invoice with no `assetId` and a witness invoice with no `witnessData`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `e-persistence` | state survives `destroy` and a page reload (IndexedDB); the same mnemonic in an empty profile starts empty; a byte backup (`exportBackup`) restores into a new profile with the static `RgbLibWeb.restoreBackup(params, config)`, then `create` has the same assets and balances and passes the checks after a restore; a wrong password, damaged bytes and another mnemonic's config are `INVALID_PARAMS`, a second restore is `WALLET_INVALID_STATE` unless `overwrite`, an open wallet is `WALLET_STORAGE_IN_USE`, the instance `restoreBackup` is `UNSUPPORTED_CAPABILITY`; a wallet open in one tab is `WALLET_STORAGE_IN_USE` in another until destroyed, another `dataDir` opens alongside                                                                                                                                                                                              |
| `f-start`       | the README quick start: `generateKeys` from the package, `RgbLibWeb.create()` with no runtime and no `unlock()`, identity, address, balance after funding; the default config (no `dataDir`) persists across a reload; an Electrum indexer rejected before opening; `checkIndexerUrl` reports Esplora and refuses Electrum                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `g-vss`         | needs the VSS server: backup → empty profile → `restoreFromVss` → the same assets, balances, UTXOs and transfers, kept across a reload, refused after connect, then the operations after a restore (below); a wallet restored from an older file (static `restoreBackup`) has `knownVersion: null`, its `backupToVss` conflicts and leaves the newer server copy, `restoreFromVss({ overwrite: true })` brings that back and uploads work again; a new device that skips the restore warns and holds its uploads, so a third device still restores the first one's state                                                                                                                                                                                                                                                                                                                       |
| `h-begin-end`   | the `beginEnd` and `psbt` carriers: a declined burn gives its inputs back and cannot be submitted; `burnBegin` shows the fee and size found on chain; repeated `burnEnd`, `inflateEnd` and `onchainSendEnd` return the same result, before and after settlement; `createUtxos` and `sendBtc` as separate steps; a declined BTC send or UTXO creation gives its inputs back, also after a reload; a one-step operation that fails at signing, at the broadcast (BTC, `inflate`, `burn`) or at the proxy (`onchainSend`) leaves nothing pending and can be retried, also after a reload; the settled burn's consignment (`getConsignment`) as base64; the send's consignment validates with `validateConsignment` (mined witnesses, `txid` from the consignment with `minConfirmations`, `asset_mismatch`, `txid_not_found`, the inspection, no consignment and an unreachable indexer rejected) |
| `i-raw-amounts` | amounts in the history of operations the public API does not have: one send to two wallets shows each its own amount; a send of units and an inflation right shows no amount for the right; a BFA mint with a lock on a test bridge shows the minted amount to both wallets (needs anvil)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `j-engine-only` | rgb-lib-wasm beta.8 alignment: `reuseAddresses` (one vanilla address, the change of a BTC send goes to it, a byte backup restores only with the same value) and `reuseColoredAddresses` (the `createUtxos` outputs on one address); an invoice with no endpoint refused without `outOfBand`, then the out-of-band flow (`getConsignment` → `provideOutOfBandConsignment` → `provideOutOfBandAck`) settles; UDA and CFA issued from bytes, listed, filtered and sent from blank invoices; `exportContract` → `importContract` makes an asset known; `inspectPsbt` of a begun BTC send, `getDescriptors` (checked, not printed), a witness receive reusing the colored address of an earlier one (a vanilla address refused), `deleteTransfers`, `link` reaching rgb-lib, `drainTo`; statics `checkProxyUrl` and `fillSpvProofs`                                                                 |

**Operations after a restore.** Before the backup the wallet creates a blind and
a witness invoice. After it, a new wallet pays both of them and two new ones. The
restored wallet sends, burns and inflates (two amounts at once), creates UTXOs,
issues an asset and sends BTC. Each transfer must settle with its own amount in
the history, and the state must be the same after a reload and a full sync.

`npm run capture:fixtures` runs `capture/fixtures.capture.mjs` with its own
config: the harness boots with a recording runtime (`harness/capture.mjs`) and
the raw values go to `tests/fixtures/` (see its README). It is not part of
`npm run test:e2e`.

Not covered: device loss with open channels (the letter h of the old spec is reused for
`h-begin-end`, and f for `f-start`), and i and j (Lightning). The old spec g
(VSS round trip) is ported as `g-vss`, without the channel-stream fence.
