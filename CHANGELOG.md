# Changelog

## Unreleased

### Changed (breaking)

- **A fungible invoice is paid the amount you pass, as in rgb-lib.**
  `onchainSend`, `onchainSendBatch` and their `beginEnd` begins send
  `amount` as given, also when it differs from the invoice's (it was
  `INVALID_PARAMS`, `Amount override does not match invoice`); omit it to
  pay the invoice's amount. The invoice and its recipient details stay as
  they are, for Witness and Blinded recipients. The receiver decides: an
  invoice made with `receiveAmountPolicy` `Exact` refuses another amount,
  and `AtLeast` a lower one; the transfer then fails, and the SDK does not
  send it again at the invoice's amount. A `donation: true` send is not
  checked: any amount goes through. If you relied on the refusal to catch
  a wrong amount, compare it with `decodeRGBInvoice()` before you send.
  Invoices with no amount, and non-fungible ones, are not affected.

## 1.0.0-beta.22

Runs on `@utexo/rgb-lib-wasm` 1.0.0-beta.9 (rgb-lib 0.3.0-beta.9, RGB
0.11.2-rc.4). Needs `@utexo/rgb-sdk-core` 1.0.0-beta.14 (rgb-lib's result
types: nullable tickers, `entropy`, receive and media shapes).

### Before you upgrade: IFA and BFA assets cannot be migrated

rgb-lib-wasm 1.0.0-beta.9 gives IFA and BFA new schema ids, and there is no
migration. NIA, CFA and UDA assets are not affected. IFA and BFA assets
issued or received with 1.0.0-beta.21 or older stay in the wallet's
database, so `listAssets()` and `getAssetMetadata()` still show them, but
they cannot move between a beta.21 and a beta.22 wallet in either direction:
the consignment, invoice, contract or fascia (`inspectFascia`) of the other
schema is refused (rgb-lib `UnknownRgbSchema`, `NATIVE_ERROR`; in
`refresh()` the incoming transfer records it as a failure, `refresh()`
itself resolves). Whether such an asset can still be sent, inflated or
burned is not verified. rgb-lib imports its schemas only while the wallet's
stock knows fewer than five (`NUM_KNOWN_SCHEMAS`); a wallet created with
beta.21 or older whose stock already knows the five beta.8 schemas does not
import the new IFA and BFA ones, so issuing or receiving a new IFA or BFA
there may fail (not verified on such a wallet). Opening a wallet saved by
beta.21 with beta.22 is not verified. Before you upgrade a wallet that holds
IFA or BFA, send those assets to a wallet that stays on 1.0.0-beta.21 with
`@utexo/rgb-lib-wasm` pinned to `1.0.0-beta.8` through npm `overrides` (a
fresh install of 1.0.0-beta.21 resolves `^1.0.0-beta.8` to beta.9), and
finish or fail their pending transfers.

### Breaking

- **IFA and BFA tickers are optional** (core 1.0.0-beta.14):
  `issueAssetIfa()` and `issueAssetBfa()` take `ticker?: string | null`
  (omitted or `null`: no ticker), and the IFA and BFA assets of
  `listAssets()` and of the issue results have `ticker: string | null`;
  `getAssetMetadata()` always has `ticker`: `null` for such an asset and
  for a CFA (it left the field out before). A given ticker
  has 1 to 16 Unicode characters, any case (IFA no longer needs upper
  case), else `INVALID_PARAMS` (rgb-lib `InvalidTicker`); a ticker that is
  not a string is `INVALID_PARAMS` before any call. NIA and UDA keep their
  rules. `RgbLibWebIssueAssetBfaParams.ticker` is optional.
- **`inspectPsbt()` `feeSat` is `number | null`**: `null` when the outputs
  exceed the inputs (was always a number). An amount above `MAX_MONEY` is
  rgb-lib `InvalidPsbt`.
- **The one-step operations are rgb-lib-wasm's own one-step calls.**
  `createUtxos`, `sendBtc`, `onchainSend`, `onchainSendBatch`, `inflate`,
  `burn`, `link` and `drainTo` called a dry-run begin, signed and ended; on
  beta.9 a dry-run begin saves and reserves nothing and its end rejects with
  `UnknownTransfer`, so they would all have failed. They now call the
  runtime's `createUtxos`, `sendBtc`, `send`, `inflate`, `burn`, `link` and
  `drainTo`: a real begin, signing with the wallet keys and the end in one
  call. If signing or the end fails, the runtime restores the wallet as it
  was before the call, so **nothing stays reserved**, as before. The
  `signal` stops the begin; once the PSBT is signed the end runs to its
  result. The results and errors are unchanged. Not changed from the
  beta.21 dry-run composition: the restore also covers a failure after the
  broadcast (a lost answer, a failed save), so the transaction is on the
  chain but unknown to the wallet, a retry can make a second transaction,
  and for `inflate`, `burn`, `link` and a send with change the RGB change of
  that transaction is not recorded. Such a failure gives no txid: call
  `syncWallet()` and look in `listTransactions()` before you retry. The
  `beginEnd` flows keep the signed PSBT and can end it again; use them where
  this matters. Such a failure is not marked apart from others, and the
  wallet uploads no VSS backup after it.
- **A custom `runtime`** (`RgbLibWasmRuntime`) must have the one-step
  methods `createUtxos`, `sendBtc`, `send`, `inflate` and `burn` (a missing
  one fails at the call with `NATIVE_ERROR`); `link` and `drainTo` are
  optional, as `linkBegin` and `drainToBegin` are (without
  one, that call is `UNSUPPORTED_CAPABILITY`). The `beginEnd` flows keep
  calling the begins with `dryRun: false`. `issueAssetIfa` and
  `issueAssetBfa` take a `string | null` ticker.
- An end that the runtime no longer takes rejects and broadcasts nothing
  (`NATIVE_ERROR`): rgb-lib `CannotEndTransfer` for a transfer that is not
  `Initiated` (failed with `failTransfers`, or ended already), before any
  proxy call or broadcast; `UnknownTransfer` for a PSBT of no begun
  operation (a dry run, or a failed batch removed with `deleteTransfers`).
  When the history shows that very send, burn or inflation submitted, the
  end resolves with it as before, now also while a send is
  `WaitingCounterparty` (waiting for the recipients' ACK after an end whose
  answer was lost; it rejected before), without posting the consignment
  again.
- **A repeated recipient ID is `INVALID_PARAMS`** (rgb-lib
  `RecipientIDDuplicated`, was `NATIVE_ERROR`).
- **`createUtxosEnd`, `sendBtcEnd` and `drainToEnd` after
  `abortPendingVanillaTx`** reject with `NATIVE_ERROR` (rgb-lib
  `UnknownTransfer`) and broadcast nothing; beta.21 broadcast such a PSBT.
  The same holds for a PSBT that another wallet instance began.
- **Result types follow rgb-lib** (core 1.0.0-beta.14); the values are
  the ones this package already returned:
  - `blindReceive()` and `witnessReceive()`: `expirationTimestamp` is a
    `number`, never `null`; `publicKey` is typed; `address` is there for a
    witness receive and left out for a blind one.
  - An allocation's `assignment.type` can be `LinkRight` or `MintRight`;
    `ReplaceRight` is gone (rgb-lib has no such assignment).
  - `media` always has `filePath`, `digest` and `mime`, a BFA's too.
  - A BFA's `knownCirculatingSupply` is always present.
  - An invoice's `assetSchema` can be `Bfa`.
- **`witnessData.blinding`** (send and batch recipients) is a u64: pass a
  `bigint` or a decimal string above 2^53; a number above 2^53 is
  `INVALID_AMOUNT`.
- **Results carry rgb-lib's `entropy`** (u64, `bigint`; core
  1.0.0-beta.14): `onchainSend()`, `onchainSendBatch()`, `inflate()`,
  `burn()`, `link()`, `linkEnd()` and `provideOutOfBandAck()` always have
  it. `beginEnd.onchainSendEnd()`,
  `inflateEnd()` and `burnEnd()` (now `OperationEndResult`; `burnEnd` gave a
  `BurnResult`) have it on the end that submits the operation, and leave it
  out when a repeated end resolves from the wallet's transfers, which do not
  keep it.

### Added

- `signet` has a default indexer, UTEXO's Esplora
  `https://sandbox.esplora-01.mint.utexo.com`, so `network: 'signet'` alone is enough (was none).

### Fixed by rgb-lib-wasm 1.0.0-beta.9

- A released transaction is decrypted with the sender key bound to the
  consignment and accepted only for the batch txid.
- `inspectFascia` refuses a fascia that omits a contract with allocations
  on a spent output, and outputs on spent outpoints are not the wallet's.
- Recipient amounts above u64::MAX are `InvalidRecipientData` instead of a
  panic; a cancelled send can be failed after its recipients ACK, and
  `refresh` never broadcasts it; a vanilla begin works when another
  operation reserved some inputs.

### Internal

- The error table is generated from tag `v1.0.0-beta.9` (no text changed).
- The fake runtime follows beta.9: a dry-run begin's PSBT ends with
  `UnknownTransfer`, a dry-run begin records no batch transfer.
- The fixtures are captured from rgb-lib-wasm 1.0.0-beta.9 (the one-step
  calls under their own names, a `beginEnd` send begin for its PSBT);
  handmade samples cover what the stand cannot produce (null ticker, null
  `feeSat`). The golden cases follow.
- The e2e "a failed one-step call reserves nothing" specs keep only the
  lost-broadcast half: signing now runs in Rust, where the page cannot make
  it fail. The `reuseColoredAddresses` spec finds the colored outputs with
  `listUnspents()` (the change no longer goes to `getAddress()`).

## 1.0.0-beta.21 (2026-12-18)

Needs `@utexo/rgb-sdk-core` 1.0.0-beta.13 (engine contract v2).

### Breaking

- **Address reuse is part of the wallet** (core `AddressReuseOptions`): a
  **new** wallet gets `reuseAddresses: false` (was `true` in 1.0.0-beta.20),
  as in rgb-lib-wasm and on React Native, so `getAddress()` gives a new
  address each time. With `reuseAddresses` / `reuseColoredAddresses` **left
  out**, `init()`, `RgbLibWeb.restoreBackup()` and `restoreFromVss()` use the
  value stored in the wallet or the backup, so wallets and backups of
  1.0.0-beta.20 open unchanged. A value **given** is strict: another value
  than the stored one is `WALLET_SETTING_MISMATCH`, before the wallet opens
  or a restore replaces anything. **Migration:** nothing, unless the app
  passes `reuseAddresses: false` explicitly for wallets beta.20 created with
  its default: leave it out (README, "Upgrading from 1.0.0-beta.20").
- **`WALLET_SETTING_MISMATCH`** (core `WalletSettingMismatchError`): an
  `RgbLibWebSettingMismatchError` with `setting` (the option name, e.g.
  `reuseAddresses`), `expected` (stored) and `provided`. It replaces
  `NATIVE_ERROR` (rgb-lib's `WalletSettingMismatch` on `init()` and
  `restoreFromVss()`) and `INVALID_PARAMS` (`RgbLibWeb.restoreBackup()` of a
  file made with another value). Find it with core's
  `findWalletSettingMismatch()`, as with the React Native engine.
- **RGB amounts are `bigint`** (core contract v2): balances
  (`getAssetBalance()`, `listAssets()` `balance`), supplies (`issuedSupply`,
  `initialSupply`, `maxSupply`, `knownCirculatingSupply`, also in
  `getAssetMetadata()`, where they were decimal strings), transfer and
  assignment `amount` (also in `listUnspents()`, `decodeRGBInvoice()` and
  `inspectConsignment()`), and `getReceivedMint()` `amount` (was a decimal
  string). In `inspectConsignment()` the genesis `issuedSupply` and
  `maxSupply` and the amount entries of `globals` and `metadata`
  (`IssuedSupply`, `BurnedAsset`, `BurnedInflation`, `AllowedInflation`;
  new type `ConsignmentAmountTag`) are `bigint` too (were decimal strings);
  `BeforeBlock`, an EVM block, stays a string. `amountBaseUnits` is removed: `amount` is exact at any size.
  RGB amounts never fail with `AMOUNT_OVERFLOW` any more. BTC amounts (sats)
  stay `number`. `JSON.stringify` throws on `bigint`.
- RGB amount inputs (`amount`, `amounts`, `inflationAmounts`) take a
  safe-integer `number`, a `bigint` or a decimal string, checked by core's
  `normalizeAmount`; anything else, zero where an amount must be positive, or
  a value above u64::MAX is `INVALID_AMOUNT` (a bad burn amount was
  `INVALID_PARAMS`). The issued plus inflatable supply may now reach
  u64::MAX (was 2^53 - 1, `AMOUNT_OVERFLOW`).
- **`drainWalletTo()`, `drainWalletBegin()`, `drainWalletEnd()` and
  `deleteFailedTransfers()` are removed**; they are now core's
  `WalletMaintenanceApi` and `IBeginEndFlows` methods, with the same
  behaviour: `drainTo({ address, feeRate?, destroyAssets: true })` resolves
  with the txid (was `{ txid }`), `beginEnd.drainToBegin()` with the unsigned
  PSBT (was `{ psbt, txid }`: use `getPsbtTxid(psbt)`),
  `beginEnd.drainToEnd({ signedPsbt })` with the txid (was `{ txid }`), and
  `deleteTransfers()` as `deleteFailedTransfers()` did. A drain without
  `destroyAssets: true` is still `INVALID_PARAMS`, now before any other
  check, also on a destroyed or watch-only wallet. The types
  `RgbLibWebDrainParams`, `RgbLibWebDrainBeginResult` and
  `RgbLibWebDeleteTransfersParams` are removed (use core's `DrainToParams`).
- **`beginEnd.onchainSendBegin()` resolves with `{ psbt, batchTransferIdx }`**
  (core `OnchainSendBeginResult`; was the PSBT string), so a declined send is
  released with `failTransfers({ batchTransferIdx })`. Pass `begun.psbt` to
  the signer.
- An invoice an RGB send pays must expire after now + 15 minutes (was 10):
  the transfer expires 10 minutes before the invoice, and rgb-lib needs at
  least 5 minutes. An earlier one is still `INVALID_PARAMS`
  (`Invoice expires too soon`), before any network call.
- A receive's `expirationTimestamp` in the past or more than ten years
  ahead is `INVALID_PARAMS` before any call (core
  `validateReceiveExpiration`; rgb-lib refused it after the call). The
  receives do not read `durationSeconds` when `expirationTimestamp` is
  given.

### Added

- `mainnet` has a default indexer, UTEXO's Esplora
  `https://esplora-01.mint.utexo.com`, so `network: 'mainnet'` alone is enough
  (was none: the shared default is Electrum, which the browser cannot use).
- Core contract v2 (`contractVersion: '2'`): needs `@utexo/rgb-sdk-core`
  with contract v2; the engine passes core's v2 conformance, call checks
  included.
- `onchainSendBatch({ recipients, donation?, feeRate?, minConfirmations?,
expirationTimestamp? })` pays several RGB invoices, of one or more assets,
  in one transaction (rgb-lib `send` with a recipient map), and
  `beginEnd.onchainSendBatchBegin()` begins it for `onchainSendEnd()`,
  resolving with `{ psbt, batchTransferIdx }`. An empty list, a duplicate
  recipient, an asset the invoice and `assetId` do not name, or an
  `expirationTimestamp` outside rgb-lib's bounds (core
  `validateSendExpiration`) is `INVALID_PARAMS` before any network call.
- `issueAssetIfa()` takes core's `linkRight`, `linkedFromContract` and
  `skipContractChecks` and passes them to rgb-lib (was always `false`,
  none, `false`).
- `refresh()` takes core's `assetId` and `filter` (`{ status, incoming }`
  with any of rgb-lib's refresh statuses: `WaitingCounterparty`,
  `WaitingSafeHeight`, `WaitingBroadcast`, `WaitingConfirmations`); another
  status is `INVALID_PARAMS`.
- The receives take core's `expirationTimestamp` (absolute Unix seconds,
  wins over `durationSeconds`) and `transportEndpoints` (at most one,
  rgb-lib's limit, core `validateTransportEndpoints`; not with `outOfBand`).

## 1.0.0-beta.20 (2026-12-16)

### Breaking

- `reuseAddresses` is back, default `true` (rgb-lib-wasm's
  `addressReuseVanilla`): `getAddress()` returns the first vanilla address
  and the bitcoin change goes to it, which links the wallet's bitcoin activity
  on-chain. The value is fixed when the wallet is created; another value on a
  stored wallet or a VSS backup fails with `WalletSettingMismatch`
  (`NATIVE_ERROR`), and `RgbLibWeb.restoreBackup()` refuses such a file
  (`INVALID_PARAMS`). Pass `reuseAddresses: false` for a new address each time.
  **Upgrading from 1.0.0-beta.19:** its wallets were created without address
  reuse, so pass `reuseAddresses: false` for them, their VSS backups and
  their backup files; only a new wallet can use the default (README,
  "Upgrading from 1.0.0-beta.19").
- `onchainSend()` and `onchainSendBegin()` reject an invoice with no transport
  endpoint with `UNSUPPORTED_CAPABILITY` instead of paying it out of band;
  pass `outOfBand: true` to do so.
- A send cancelled after its consignment post failed rejects with the new code
  `SEND_CANCELLED` (was `NATIVE_ERROR`), and its reserved inputs are released
  and the release is uploaded to VSS. If they could not be released, the error
  is still `SEND_CANCELLED` and its message says to call `failTransfers()`.
- A mainnet wallet opens with NIA, UDA and CFA (was NIA only) without
  `allowRecklessSchemas`, as rgb-lib allows.

### Added

New `RgbLibWeb` methods (on `wallet.engine` with `UTEXOWallet`):

- `provideOutOfBandAck()`, `provideOutOfBandConsignment()`
- `issueAssetUdaFromBytes()`, `issueAssetCfaFromBytes()`, `issueAssetBfa()`
- `exportContract()`, `importContract()`
- `inspectPsbt()`, `getDescriptors()`
- `drainWalletTo()`, `drainWalletBegin()`, `drainWalletEnd()`
- `deleteFailedTransfers()`
- `link()`, `linkBegin()`, `linkEnd()`
- static `RgbLibWeb.checkProxyUrl()`, `RgbLibWeb.fillSpvProofs()`

New options:

- `outOfBand` on `onchainSend()`, `onchainSendBegin()` and the receives
- `quota`, `receiveAmountPolicy`, `encryption` on the receives; `address` on
  `witnessReceive()`
- config `reuseColoredAddresses`

### Fixed

- `onchainSend()` pays a blank invoice with a UDA: rgb-lib makes every blank
  invoice `Any`, which the SDK turned into a fungible amount. A UDA now moves
  its token; an amount other than 1 rejects with `INVALID_PARAMS`.
- A send to an invoice with several transport endpoints uses the first one
  (rgb-lib-wasm takes one) instead of failing with `INVALID_PARAMS`.
- The README no longer advises calling the end of a cancelled send again; it
  says to begin a new send.

## 1.0.0-beta.19

### Breaking

- Upgraded `@utexo/rgb-lib-wasm` from `1.0.0-beta.7` to `1.0.0-beta.8`.
  The new runtime cannot read wallets or backups created by WASM beta.7.
  Custom runtimes must expose `Wallet` and `Invoice` instead of `WasmWallet`
  and `WasmInvoice`. `listTransfers()` no longer returns `consignmentPath`.
- VSS signing keys now derive from the BIP-39 seed, matching WDK and React
  Native. Backups signed with the old phrase-derived key and backups in
  the legacy `wallet_<masterFingerprint>` store are no longer read.
- The instance method `wallet.restoreBackup()` and the offline validator
  `RgbLibWeb.validateConsignmentOffchain()` now reject with
  `UNSUPPORTED_CAPABILITY`. Use the static methods below.

### Added

- `RgbLibWeb.restoreBackup({ bytes, password, overwrite? }, config)` restores
  a file before `RgbLibWeb.create(config)`. Overwrite requires a matching
  wallet profile. A file restore clears the known VSS version and marks
  the wallet for backup.
- `RgbLibWeb.validateConsignment(consignment, params)` validates through
  Esplora without opening a wallet. Pass `txid` for an unbroadcast witness
  and `evmRpcUrls` for BFA mints. Invalid consignments return `valid: false`.
  Argument and network errors reject.
- `getVssBackupInfo()` reports `knownVersion`. Pending changes, revisions,
  versions and upload errors persist in IndexedDB. `backupRequired` also
  covers a missing or different server version.

### Fixed

- `inspectConsignment()` recognizes the close methods returned by WASM beta.8.
- Opening and restoring a wallet now lock the same IndexedDB snapshot
  across network settings and equivalent directory paths.

## 1.0.0-beta.18

### Breaking

- **VSS store per network and witness version.** A derived identity now uses
  `wallet_<masterFingerprint>_<network>_<witnessVersion>_web` instead of
  `wallet_<masterFingerprint>`, so a mnemonic's `utexo` and `signet`, or
  Taproot and SegWit v0, wallets no longer share one backup. Existing
  backups stay readable: when the new store has none, `restoreFromVss()`
  restores from the old one, and the check for an unrestored backup looks
  there too. A wallet moves to the new store only when the backup in the
  old one is its own: before its first automatic upload, online or offline,
  it uploads there once, over the version it saw last, then to its new
  store. If another device wrote a newer one, automatic uploads are held
  with a warning until a restore or an explicit `backupToVss()`.
  `getVssBackupInfo()` reports the new store. An explicit `vss` config does
  not change.

### Changed

- **Default signet proxy**: `rpcs://sandbox.rgb-proxy.utexo.com/json-rpc`,
  as on React Native. The previous one, `staging.rgb-proxy.utexo.com`,
  answers 404. Signet still has no default indexer: set an Esplora
  `indexerUrl` (UTEXO serves signet over Electrum only, and mempool.space's
  Esplora answers no CORS preflight, which rgb-lib-wasm's requests need).
- **Default VSS server**: UTEXO's dev server,
  `https://dev.vss-server.mint.utexo.com/vss`, on every network with a
  default, mainnet included, as on React Native. rgb-sdk-core's default
  (`vss-server.utexo.com`) does not resolve, so automatic VSS backups failed
  unless `vssUrl` was set. Exported as `DEFAULT_VSS_SERVER_URL`. Regtest and
  signet_custom are still off without `vssUrl` or `vss`.

### Added

- **`RgbLibWeb.inspectConsignment(consignment, options?)`** and
  **`RgbLibWeb.validateConsignmentOffchain(consignment, { txid, network })`**,
  static, over the rgb-lib-wasm functions of the same names. They need no
  wallet, keys or network and take the bytes or the base64 string
  `getConsignment()` returns. Inspection reads the asset, the genesis and the
  selected bundles (`'terminals'` by default, `'all'` or `{ witness }`); it
  does not validate. Offchain validation uses the bundled witnesses: it does
  not show that the transaction is confirmed, does not check that the
  consignment proves `txid`, and gives `external_anchors` for a BFA history
  with a mint. An invalid consignment resolves with `valid: false`. 64-bit
  integers are decimal strings.

## 1.0.0-beta.17 (unreleased)

Needs `@utexo/rgb-sdk-core` 1.0.0-beta.12.

### Breaking

- `RgbLibWasmWallet` needs `listPendingVanillaTxs` and
  `abortPendingVanillaTx`: a custom runtime passed as `runtime` must follow.
  The pinned runtime already has both.

### Added

- **`beginEnd.listPendingVanillaTxs()` and
  `beginEnd.abortPendingVanillaTx(txid)`** (core's `IPendingVanillaTxs`).
  `sendBtcBegin` and `createUtxosBegin` reserve their BTC inputs until their
  end, also after a reload. If the user declines, abort releases them, which
  `failTransfers` does not do. Get the txid from the begin's PSBT with core's
  `getPsbtTxid(psbt)`. Both work offline and on a watch-only wallet. Abort
  resolves once the change is saved to IndexedDB; if the save fails, call it
  again. It then queues the automatic VSS backup. It rejects with
  `NATIVE_ERROR` when no such operation is pending. It does not invalidate a
  signed PSBT.
- **Network `signet_custom`**, as on React Native: a signet with its own
  challenge (rgb-lib's `SignetCustom`). It has no default endpoints: set an
  Esplora `indexerUrl` and the `proxyEndpoint`. VSS is off unless `vssUrl` or
  `vss` is set. The other networks, `utexo` included, do not change.
- `decodeRGBInvoice` decodes custom signet (`sbc`) invoices; they were
  rejected.

### Fixed

- **Transfer history shows the right amount of outgoing transfers**, in
  `listTransfers()` and everything built on it (WebRGB included). `amount` and
  `amountBaseUnits` of a send, burn, inflation or mint are now always the
  requested amount of that transfer. Before, a partial send or burn showed its
  change, and each transfer of an inflation of several amounts showed their
  total. A transfer that moves a right, not an amount, has no amount. Receives
  and issuances do not change, nor do `requestedAssignment` and `assignments`.
  Only the reported amount was wrong, not what was sent or burned: an app that
  stored amounts from the history should read them again.
- **A failed `sendBtc`, `createUtxos`, `onchainSend`, `inflate` or `burn` no
  longer leaves its inputs reserved**, as on React Native. If signing or the
  end failed, the BTC operation stayed pending, or the RGB transfer stayed
  `Initiated`, also after a reload, and a retry could fail with
  `INSUFFICIENT_FUNDS`. The `beginEnd` begins still reserve theirs. Anything
  already left behind stays: release it with
  `beginEnd.abortPendingVanillaTx(txid)` or
  `failTransfers({ batchTransferIdx })`, only if you are sure its transaction
  was not sent. An error can still come after the transaction was accepted, so
  check before you retry: a retry can send a second one.

## 1.0.0-beta.16

Runs on `@utexo/rgb-lib-wasm` **1.0.0-beta.7** (was 1.0.0-beta.5). Wallets and
backups made with beta.5 open and keep working, receives pending at the
upgrade included.

### Breaking

- **`reuseAddresses` is removed**, as in the runtime and rgb-lib: every
  `getAddress` and `witnessReceive` gives a new address. Any value but `false`
  is `INVALID_CONFIG`. A wallet created with it keeps its funds and pending
  receives on the addresses it already gave out.
- `getConsignment` of a transfer without a consignment is now
  `CONSIGNMENT_NOT_FOUND` (was `NATIVE_ERROR`), as on React Native.
- `getReceivedMint` rejects with `CONSIGNMENT_NOT_FOUND` when it cannot read
  the asset from the checked consignment (see Added). beta.5 dropped a
  receive's consignment once it settled, so this includes a mint that settled
  before the upgrade; mints pending at the upgrade keep theirs.
- `RgbLibWasmRuntime` needs `inspectConsignment`, and `RgbLibWasmWallet` has
  `getConsignment(transferIdx)` instead of `getBurnConsignment`: a custom
  runtime passed as `runtime` must follow.

### Added

- **`getReceivedMint` returns `assetId`**, as on React Native: read from the
  consignment the runtime checked, which must hold the mint's `opid`
  (`CONSIGNMENT_NOT_FOUND` otherwise). A mint for an invoice without an asset
  now works over WebRGB.
- **`getConsignment(assetId, txid)` serves any transfer**, as on React Native:
  the sent consignment of a send, burn or mint, the received and validated one
  of a receive. It was burns only. beta.5 did not keep the consignment of a
  send it ended or a receive that settled, so for those made before the
  upgrade it is `CONSIGNMENT_NOT_FOUND`. So is a `txid` whose transfers of
  the asset carry different consignments.
- Error code `CONSIGNMENT_NOT_FOUND`.

## 1.0.0-beta.15

Needs `@utexo/rgb-sdk-core` 1.0.0-beta.11.
Runs on `@utexo/rgb-lib-wasm` **1.0.0-beta.5** (was 1.0.0-beta.4).

### Breaking

- **Wallet state from beta.4 does not open.** The beta.5 snapshot has
  required fields beta.4 never wrote, so `init()` rejects (`NATIVE_ERROR`,
  "Deserialize error: missing field …") on a profile that holds beta.4 state
  for that wallet, and a byte or VSS backup made with beta.4 does not restore.
  Before upgrading a wallet that holds RGB assets, send them to a wallet
  created with beta.5: a mnemonic alone recovers only bitcoin.
- Opening a wallet that is already open in another tab or instance of the same
  browser profile now rejects with `WALLET_STORAGE_IN_USE` (see Added).

### Fixed

- **Mainnet wallets open again.** rgb-lib refuses a mainnet wallet that
  supports IFA or BFA unless `allowRecklessSchemas` is set, and the wallet
  always asked for every schema with the flag off, so `init()` failed with
  `Cannot use Ifa schema on mainnet`. A mainnet wallet now opens with NIA only
  unless `allowRecklessSchemas` is `true` (see Added).

### Added

- **`allowRecklessSchemas`** option, default `false`, as in rgb-lib and on
  React Native. With `true`, a mainnet wallet opens with every schema. Without
  it, on mainnet, `issueAssetIfa`, `inflate`, `burn`, the inflate and burn
  begin/end steps, `getConsignment` and `getReceivedMint` reject with
  `UNSUPPORTED_CAPABILITY` before any runtime call, and `getBfaCapabilities()`
  is all `false`. Other networks are unchanged.
- **`getAssetMetadata(assetId)`** (core's `AssetMetadataApi`) returns the
  contract metadata: schema, name, ticker, precision, details, timestamp and
  the initial, maximum and known circulating supply as exact decimal strings,
  plus `rejectListUrl` and the linked contracts when set. It is offline; an unknown asset is `ASSET_NOT_FOUND`. WebRGB's
  `getAssetMetadata` uses it.
- **One open wallet per browser profile** — `init()` takes a Web Lock on the
  wallet's IndexedDB state until `destroy()`. A second open of the same wallet
  (keys, network, `dataDir`) rejects at once with `WALLET_STORAGE_IN_USE`, the
  React Native code, instead of two tabs overwriting each other's state.
  Without the Web Locks API the wallet opens without the lock.
- **`signal` (web only)** — `createUtxos`, `sendBtc`, `onchainSend`,
  `inflate`, `burn`, the `beginEnd` begin steps, `refresh`, `refreshWallet`,
  `syncWallet`, `getReceivedMint` and `unlock(params, { signal })` take an
  optional `AbortSignal`. When it fires, the call rejects with the new code
  `ABORTED` and the wallet is left as before the call; an end step that
  broadcast is never reported as aborted. `RgbLibWebCallOptions` is exported.
- **`getConsignment(assetId, txid)`** (core's `ConsignmentApi`) returns the
  consignment of an ended burn as base64, as on React Native: WebRGB's burn
  proof. Burns only; another txid is `NATIVE_ERROR`.
  `getBfaCapabilities().consignment` is now `true` while the wallet is open.
- **`checkIndexerUrl(url)`** (core's `IndexerCheckApi`) resolves with
  `{ indexerProtocol: 'esplora' }`; an Electrum URL is
  `UNSUPPORTED_CAPABILITY`.
- **`witnessVersion`** option: `'taproot'` (default) or `'segwit-v0'`, as on
  React Native. It is part of the wallet ID (the same ID as React Native for
  the same keys).

### Changed

- `syncWallet()` syncs the colored keychain, then the vanilla one with a
  lookback of 20, as React Native does; reads that sync (`getBtcBalance`,
  `listUnspents`, `listTransactions` without `skipSync`) sync inside the
  runtime. The connection sets React Native's `vanillaSyncLookback` (20) and
  `failedWitnessReceiveGraceSecs` (one day).
- BFA assets: `knownCirculatingSupply` replaces `initialSupply` (the runtime
  dropped it). An asset whose reject list is an EVM contract has no
  `rejectListUrl`.
- A transfer's change is `changeUtxos` (a list) in the runtime; the public
  transfer is unchanged.

## 1.0.0-beta.14

Needs `@utexo/rgb-sdk-core` with `ReceivedMintApi` (1.0.0-beta.11).

### Added

- `getReceivedMint(recipientId, options?)` (core's `ReceivedMintApi`) returns the checked BFA mint paying a recipient ID (`opid`, `lockId`, `amount`, `beforeBlock`, `evmChainId`, `bridgeContract`; u64 values as exact decimal strings) or `undefined`. It is offline; `{ refreshIncoming: true }` first refreshes pending incoming transfers only, so no send or burn is progressed; a refresh failure reported for that receive rejects (`NATIVE_ERROR`) instead of reading as no mint. Receiving a mint needs the chain's `evmRpcUrls` entry.
- **Prepare, approve, submit** — `wallet.beginEnd` is now present: core's begin/end flows plus `burnBegin(params)` and `burnEnd({ signedPsbt })`. `burnBegin` returns the unsigned `psbt`, `txid`, `batchTransferIdx`, exact `fee` (sat), `vbytes` and `feeRate`, and signs nothing. Calling `onchainSendEnd`, `inflateEnd` or `burnEnd` again with the same signed PSBT resolves with the result if the operation was already submitted.
- `wallet.psbt` (`signPsbt`, `estimateFee`) is present on a wallet with the mnemonic and absent on a watch-only wallet. `signPsbt` signs with the wallet's own keys and refuses a `mnemonic` argument.

### Changed

- `capabilities.beginEndFlows` is now `true`, and `capabilities.psbtSigning` is `true` unless the wallet is watch-only.

## 1.0.0-beta.13

### Added

- **Burn** — `RgbLibWeb` implements `BurnApi`: `burn({ assetId, amount,
burnRecipient?, feeRate, minConfirmations })` (begin, sign, end over
  `@utexo/rgb-lib-wasm`) and `getBfaCapabilities()`. Params are checked by
  core's `validateBurnParams`; a watch-only wallet rejects with
  `UNSUPPORTED_CAPABILITY`. `consignment` is `false`: beta.4 has no
  consignment export, so `getConsignment()` is absent.

### Fixed

- **IFA assets (e.g. USDT) can be received** — `@utexo/rln-wasm` bumped from
  `0.10.0-beta.3` to `0.15.0-beta.3`. The old build carried a stale IFA schema
  ID, so a receiving wallet silently rejected every incoming IFA transfer: no
  ACK was posted, the sender's transfer stayed `WaitingCounterparty` and the
  receiver never got the asset (rgb-lightning-node#126, fixed in
  rgb-lib-wasm#25)

### Changed

- **Lightning APIs are rejected on mainnet** — with the new `rln-wasm`, Lightning
  operations (peers, channels, invoices, payments) on a mainnet wallet fail with
  `LightningUnsupportedOnMainnet` instead of running. On-chain APIs are
  unaffected, and the SDK ships no mainnet defaults

## 1.0.0-beta.11

All four align the web surface with `@utexo/rgb-sdk-rn` (RN parity), so app code
ports across web ↔ RN unchanged.

- **`openChannel` now opens _and funds_ the channel** — `openChannel(params, opts?)`
  returns `Promise<WebOpenChannelResult>` (`{ temporaryChannelId, fundingTxid?,
fundingTxHex? }`) instead of `Promise<string>` (bare temporary channel id).
  It polls for the funding request, builds and signs the funding tx (BDK) and
  submits it, resolving once the funding tx is submitted (poll `listChannels()`
  for readiness). Previously it only opened the channel and left it unfunded.
  `opts` accepts `{ fundingTimeoutMs?, pollIntervalMs? }`. RN's node funds
  channels internally and returns the shared `OpenChannelResult`;
  `WebOpenChannelResult` is a superset that adds the web-only funding fields.
  Migration: `const { temporaryChannelId } = await wallet.openChannel(params)`
- **`connectPeer(peerUri)` takes a single `'pubkey@host:port'` string** instead
  of `connectPeer(peerAddr, peerPubkey)`. Matches RN's `connectPeer(peerPubkeyAndAddr)`.
  Migration: `wallet.connectPeer('<pubkey>@<host>:<port>')`
- **`closeChannel(...)` is now `async` (`Promise<void>`)** — was synchronous (`void`)
- **`invoiceStatus()` / `getLightningReceiveStatus()` return `RlnInvoiceStatus`**
  (`'Pending' | 'Claimable' | 'Claiming' | 'Succeeded' | 'Cancelled' | 'Failed' |
'Expired'`) instead of the legacy `InvoiceStatus` (`'Paid'`). Send-side
  `getLightningSendStatus()` likewise returns `RlnPaymentStatus | null`

### Changed

- **`RlnWalletManager` is now standalone** — it no longer extends
  `BaseWalletManager` (removed). `binding` and `signer` are required and
  non-null; every public method stays `async` so validation/disposal failures
  surface as promise rejections
- **Wallet contract consolidated on `IUTEXOWallet`** — the `IWalletManager` /
  `IUTEXOProtocol` interface family is gone. `UTEXOWallet` implements the shared
  `IUTEXOWallet` contract whole, with platform-specific surface (PSBT signing,
  begin/end flows) on the optional `psbt` / `beginEnd` carriers
- **LSP moved to core** — `UtexoLsp` / `UtexoLSPClient` and the LSP types are now
  re-exported from `@utexo/rgb-sdk-core` (previously `src/lsp/`); the public API
  of this package is unchanged
- Source comments and JSDoc trimmed to state contracts and invariants only;
  README method-reference headings no longer name the removed interfaces

## 1.0.0-beta.10

**Breaking — RLN-only architecture.** The SDK now runs entirely in the browser
through `rln-wasm-sdk` (rgb-lightning-node WASM), covering **native Lightning** in
addition to RGB on-chain. No external RGB Node server is required. The previous
`@utexo/rgb-lib-wasm` stack has been removed.

### Added

- **Native Lightning** — invoices, payments, channels, keysend, and HODL invoices
  via `RlnNodeBinding` (`src/lightning/RlnNodeBinding.ts`) over a direct `RlnWasmNode`
- **LSP support** — `UtexoLSPClient` / `UtexoLsp` (`src/lsp/`) with typed models and
  errors for the UTEXO LSP bridge (see `docs/lsp.md`)
- **Async payments** — documented in `docs/async-payments.md`
- `RlnWasmBinding` (`src/binding/RlnWasmBinding.ts`) — `IRlnSdkBinding` impl using a
  single `RlnWasmWallet` for wallet ops plus a direct `RlnWasmNode` for Lightning and
  NIA/CFA issuance
- `RlnNodeBinding` — `IRlnNodeBinding` impl wrapping `RlnWasmNode`
- `RlnWalletManager` (`src/wallet/rln-wallet-manager.ts`) — extends `BaseWalletManager`
  - `RlnSigner`
- `RlnSigner` (`src/signer/RlnSigner.ts`) — `ISigner`; delegates PSBT signing to the
  BDK path (`@bitcoindevkit/bdk-wallet-web`)
- `initRlnWasm()` (`src/wasm/initRln.ts`) — singleton WASM initializer, called
  internally by `RlnWasmBinding.create()`
- Vendored RLN contracts: `src/types/rln-model.ts`, `src/interfaces/IRln*.ts`, and
  `src/binding/RlnDefaults.ts` (`DEFAULT_RLN_URLS` / `DEFAULT_INDEXER_URLS`),
  re-exported via the `src/rln` barrel
- **VSS cloud backup — zero-config, automatic** — identity (signing key +
  `wallet_<masterFingerprint>` store id) is derived from the mnemonic at `init()`;
  the server defaults to `DEFAULT_VSS_SERVER_URL` (`vssUrl` param to override,
  `null` to disable). Every state-changing op uploads an encrypted wallet
  snapshot in the background, and LDK/channel state (channel monitors/manager,
  per-channel RGB state) replicates continuously to a separate `-ldk` stream
  while the node runs
- **Explicit one-call VSS restore** — `restoreFromVss({ takeoverFence? })` in the
  init→unlock gap restores the wallet stream immediately (returns
  `{ walletRestored, serverVersion }`, throws on failure — no silent fresh
  start); channel state restores at the `unlock()` that follows. Restore is
  never automatic. `takeoverFence` defaults to `true` (a wiped/dead device can
  never release its single-writer fence); pass `false` when the old device may
  still be running. `RlnVssRestoreResult` type exported
- **VSS safety rails** — `unlock()` on a fresh wallet logs a loud warning when an
  unrestored cloud backup exists (the next auto-backup would overwrite it);
  `vssClearFence()` for a bare fence clear (RN parity); `ldkVssBackupInfo()`
  channel-replication health (a held fence surfaces in `lastError`; recover with
  `disableLdkVssReplication()` → `vssClearFence()` → `unlock()`)
- New examples: `apay-lightning-address`, `lightning-payment`,
  `lightning-channels-keysend`, `lsp-bridge`, `utexo-vss-backup-restore`

### Changed

- Swapped WASM backend: dropped `@utexo/rgb-lib-wasm`, added `rln-wasm-sdk`;
  `@utexo/rgb-sdk-core` now resolves via a local `file:` link
- Reworked `UTEXOWallet` (`src/utexo/utexo-wallet.ts`) as the single public API
  implementing `IWalletManager` + `IUTEXOProtocol`, mirroring `@utexo/rgb-sdk-rn` so
  app code ports across web ↔ RN
  - **Three-phase lifecycle (RN parity)**: `new UTEXOWallet(params)` stores params
    synchronously; `await wallet.init()` does all local setup and returns the
    wallet LOCKED; the init→unlock gap is the explicit VSS-restore window;
    `await wallet.unlock()` validates the password and brings it online. Both
    phases are idempotent and retryable; `UTEXOWallet.create(params)` does all
    three and `initialize()` aliases init + unlock
  - **One-call UX**: `indexerUrl` / `transportEndpoint` / `proxyUrl` default per
    network, and `create` auto-connects to the indexer non-fatally (unreachable
    indexer → offline wallet + warning; check `isOnline()`, retry with `goOnline()`)
  - `send` / `onchainSend` / `payLightningInvoice` are atomic — signed with the stored
    mnemonic via `RlnSigner`

### Removed

- `@utexo/rgb-lib-wasm` dependency and its stack: `WasmRgbLibBinding`, `WasmTypes`,
  `WasmSigner`, `src/wasm/init.ts`, the old dual-wallet `WalletManager`, and
  `src/utexo/restore.ts`
- Legacy tests: `restore.test.ts`, `utexo-mocked.test.ts`,
  `utexo-wallet-mocked.test.ts`, `wallet-init-params.test.ts`, and the `rgb-lib-wasm`
  mock. `tests/utexo-flows.test.ts` updated to assert the new `UTEXOWallet` surface

## 1.0.0-beta.9

### Added

- `WalletInitParams.reuseAddresses` — optional `boolean` (default `false`); passed to `WasmWallet` as `reuse_addresses` to pin addresses per keychain instead of rotating automatically
- `WalletInitParams.vanillaKeychain` — optional `number | null` (default `0`); controls the BIP32 keychain index used for the vanilla (BTC) wallet
- `WalletInitParams.maxAllocationsPerUtxo` — optional `number` (default `5`); forwarded to `WasmWallet` as `max_allocations_per_utxo`
- `WasmRgbLibBinding.rotateVanillaAddress()` — rotates the pinned vanilla address (`rotate_address(0)`); requires wallet created with `reuseAddresses: true`
- `WasmRgbLibBinding.rotateColoredAddress()` — rotates the pinned colored address (`rotate_address(1)`); requires wallet created with `reuseAddresses: true`
- `WalletManager` forwards all three new params to `WasmRgbLibBinding.create()`
- Jest test suite (`tests/wallet-init-params.test.ts`) covering default values and forwarding of all new fields, plus `rotateVanillaAddress` / `rotateColoredAddress` behavior

### Changed

- `rotateAddress(keychain: number)` removed in favor of the explicit `rotateVanillaAddress()` / `rotateColoredAddress()` split, matching the Node.js rgb-lib binding API

## 1.0.0

Initial release of `@utexo/rgb-sdk-web` — a browser-first rewrite of the RGB SDK.

### Added

- `WalletManager` — async factory (`WalletManager.create(params)`) wrapping `WasmRgbLibBinding` and `WasmSigner`
- `UTEXOWallet` — higher-level dual-wallet (layer1 BTC + utexo RGB) extending `UTEXOWalletCore` from `@utexo/rgb-sdk-core`
- `WasmRgbLibBinding` — `IRgbLibBinding` implementation backed by `@utexo/rgb-lib-wasm` (WasmWallet)
- `WasmSigner` — `ISigner` implementation delegating PSBT signing to the embedded WasmWallet mnemonic
- `initWasm()` — singleton WASM initializer; called automatically by `WasmRgbLibBinding.create()`
- `decodeRGBInvoice(params)` — invoice decoding via `WasmInvoice` (new in `@utexo/rgb-lib-wasm`)
- `sendBegin(params)` — send from invoice string; decodes invoice internally to build the recipient map
- `sendBeginBatch(params)` — send from a pre-built `RecipientMap`
- `WasmTypes` — supplemental TypeScript types (`WasmJson.*`) matching the raw snake_case WASM JSON shapes
- `restoreUtxoWalletFromBackup(params)` — restore dual-wallet state from encrypted `Uint8Array` bytes into IndexedDB
- `restoreUtxoWalletFromVss(params)` — restore wallet state from VSS cloud backup
- Browser HTML examples (`wallet-manager.html`, `utexo-wallet.html`, `rgb.html`, `bitcoin.html`, `backup.html`) served via `npm run examples` (Vite on `:8888`)
- ESM-only build via `tsup` → `dist/index.mjs` + `dist/index.d.ts`

### Architecture

- Browser-only — no Node.js built-ins; wallet state persisted to IndexedDB via the WASM layer
- All RGB operations run locally in WebAssembly; no external RGB Node server required
- Monorepo siblings: `@utexo/rgb-lib-wasm` (WasmWallet) and `@utexo/rgb-sdk-core` (shared base classes, types, error hierarchy)
