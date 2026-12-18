# Architecture

For contributors to this package. Users need only the [README](../Readme.md).

## Layout

```
src/
  index.ts            exports only
  rgb-lib-web.ts      RgbLibWeb: the public API, 30 SharedWalletApi methods (contract v2), burn
  backend.ts          lifecycle (init, connect, destroy), admission, serial queue
  operations.ts       per method: prepare (checks, WASM arguments) and execute
  engine-only.ts      the same for the methods only RgbLibWeb has (not on the facade)
  consignment.ts      the wallet-less statics: inspect, validate, fillSpvProofs, checkProxyUrl
  file-restore.ts     RgbLibWeb.restoreBackup(): file restore before create()
  config.ts           options, defaults per network, config checks
  keys.ts             mnemonic or public keys, watch-only
  errors.ts           public error codes, shared by every layer
  runtime/            everything tied to the @utexo/rgb-lib-wasm version
    load.ts           loads the WASM module once per page
    types.ts          the runtime API this package calls
    session.ts        the open wallet: handle, sync, sign, flush; walletProfile()
                      (keys, snapshot key, lock and state keys of a config)
    snapshots.ts      rgb-lib-wasm's IndexedDB snapshots, for the file restore
    lock.ts           the Web Lock on an open wallet (WALLET_STORAGE_IN_USE)
    psbt.ts           fee, size and txid of a PSBT before approval
    codec.ts          decoding of every rgb-lib-wasm `Wallet` result to the core types
    rgb-lib-messages.generated.ts   beta.9 error table (generated)
```

## Rules

- Imports point one way: `rgb-lib-web` → `backend` → `operations` →
  `runtime/`. `config`, `keys` and `errors` are shared; `runtime/` imports
  nothing from `backend` or `operations`.
- A runtime upgrade changes `runtime/` (and the fixtures and golden results)
  only.
- A new file only when an existing one passes about 800 lines or gets a second
  job. No `utils/`: each helper belongs to the layer that uses it.
- Each file starts with what it does, who calls it and what it depends on.

`prepare` runs before the call is queued and has no side effects, so an
invalid call fails at once. `execute` runs as one queued task: WASM calls
never overlap. A synchronous WASM mutation is reported only after it is
flushed to IndexedDB.

A call's optional `signal` is split off its params before they are copied
(a copy would lose the `AbortSignal`). A call that has not started when the
signal fires rejects with `ABORTED` and never runs; once it runs, the signal
goes only to the runtime calls that take one (the begin steps, sync, refresh,
goOnline), so an end step that broadcast is never reported as aborted.

## Decoding rules

The runtime is `@utexo/rgb-lib-wasm` 1.0.0-beta.9; the normative source is its
tag `v1.0.0-beta.9` (`1e1a34e`). IFA and BFA have new schema ids in beta.9:
assets of beta.8 stay listed but cannot move to or from a beta.9 wallet
(`UnknownRgbSchema`); NIA, CFA and UDA are not affected. The captured fixtures are still beta.8 captures: beta.9 changes no
captured shape except a null IFA/BFA ticker and a null `inspectPsbt`
`feeSat`, which the handmade samples cover, until they are captured again.

The one-step operations call rgb-lib-wasm's own one-step methods
(`createUtxos`, `sendBtc`, `send`, `inflate`, `burn`, `link`, `drainTo`): a
real begin, signing and the end in one call that restores the wallet on any
failure. Since beta.9 a dry-run begin saves and reserves nothing and its end
is `UnknownTransfer`, so no begin passes `dryRun: true` before an end.

- Each result is decoded in two stages. `decode*` checks the raw value and
  keeps numbers exact (u64 and i64 stay `BigInt`); a value that breaks the
  Rust type fails with `INVALID_NATIVE_RESPONSE`. `public*` converts to the
  core types (contract v2): RGB amounts stay `bigint`; sats, timestamps and
  counts become `number`, and one above `Number.MAX_SAFE_INTEGER` fails with
  `AMOUNT_OVERFLOW` rather than round (sats and timestamps always fit).
- Input amounts go through core's `normalizeAmount` and
  `normalizeIssuanceAmounts` in `prepare`: a safe-integer `number`, a
  `bigint` or a decimal string up to u64::MAX, else `INVALID_AMOUNT`, before
  any call; the runtime gets `bigint`.
- Containers are strict: a `Map` where Rust has a map keyed by integers
  (`refresh`), a plain object for `unknownQueryParams`, `undefined` for an
  absent `Option`.
- Integers are checked by their Rust type (`u8`, `u32`, `i32`, `u64`, `i64`);
  enum variants must be ones beta.9 has.
- `FIELDS` in `src/runtime/codec.ts` lists every field of the beta.9 structs
  the adapter reads, each `mapped` (public), `internal` (used, not public) or
  dropped with the reason. Only `mapped` and `internal` fields are read;
  unknown fields are ignored at runtime, so an additive runtime release keeps
  working, and fail the fixture schema test (`tests/unit/codec.test.mjs`).
- Inputs go in the wire form beta.9 takes: `BigInt` for u64 amounts, expiry,
  fee rates and `WitnessData`; objects, not JSON strings, for `Wallet.create`;
  a `Map` by chain ID for `evmChains`; the VSS key as 32 bytes.
- Runtime errors (JS `Error`s with the variant in `code`) map to public codes
  by their message, with the table in
  `src/runtime/rgb-lib-messages.generated.ts`, generated from the Rust source;
  other messages are `NATIVE_ERROR`.

## Status

| Step                                                                                                    | State |
| ------------------------------------------------------------------------------------------------------- | ----- |
| 1. Remove RLN, depend on the split core and `@utexo/rgb-lib-wasm`                                       | done  |
| 2. Move `RgbLibWeb` and its tests here                                                                  | done  |
| 3. Load the WASM runtime inside the package                                                             | done  |
| 4. One-call start: `RgbLibWeb.create()`, `generateKeys`, one config object                              | done  |
| VSS backup: zero config, `backupToVss()`, automatic upload                                              | done  |
| VSS restore before connect, unrestored-backup hold                                                      | done  |
| Byte backup: `exportBackup()`, static `RgbLibWeb.restoreBackup()` before `create()`                     | done  |
| VSS backup and restore e2e against a local VSS server                                                   | done  |
| Burn: `burn()`, `getBfaCapabilities()`, `getConsignment()`                                              | done  |
| Prepare, approve, submit: `beginEnd` and `psbt` carriers, with e2e                                      | done  |
| rgb-lib-wasm 1.0.0-beta.5: Web Lock, `signal`, `witnessVersion`, `checkIndexerUrl`                      | done  |
| `allowRecklessSchemas` (mainnet schemas) and `getAssetMetadata()`, unit tests                           | done  |
| rgb-lib-wasm 1.0.0-beta.7: any transfer's consignment, `assetId` in `getReceivedMint()`                 | done  |
| rgb-lib-wasm 1.0.0-beta.8: `RgbLibWeb.validateConsignment()` through Esplora, with e2e                  | done  |
| Requested amounts of outgoing transfers in the history, with e2e                                        | done  |
| `signet_custom` network, unit tests                                                                     | done  |
| `listPendingVanillaTxs()`, `abortPendingVanillaTx()`; a failed one-step reserves nothing; e2e pending   | done  |
| rgb-lib-wasm 1.0.0-beta.9: one-step calls are the runtime's own, optional IFA/BFA ticker, unit tests     | done  |
