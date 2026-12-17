# Backup and restore in detail

The [README](../Readme.md#backup-and-restore) covers everyday use. This page
lists the full rules.

## VSS backup

VSS (cloud) backup is on by default, with no setup. The default server is
UTEXO's dev server (`DEFAULT_VSS_SERVER_URL`), on mainnet too, until there is
a production one. On regtest and signet_custom it is off unless `vssUrl` or
`vss` names a server, so these wallets do not upload to the shared server.
`vssUrl: null` turns it off on any network.

- `init()` derives the identity from the mnemonic: store
  `wallet_<masterFingerprint>_<network>_<witnessVersion>_web` (for example
  `wallet_73c5da0a_utexo_taproot_web`), signing key
  `HMAC-SHA256("utexo-vss-signing-key-v1", seed)` of the 64-byte BIP-39 seed
  (empty passphrase), as in wdk-wallet-rgb. The key goes to the runtime
  only; it is not kept, logged or put in errors. Each network and witness
  version has its own store, and React Native's (`…_rn`) are apart: the
  backup formats differ.
- **Earlier backups are not read.** Wallets and backups made with
  `@utexo/rgb-lib-wasm` 1.0.0-beta.7 do not open with beta.8, so this
  release reads no earlier VSS identity: not the same store with the key
  from the phrase (core `deriveVssSigningKeyFromMnemonic`), and not the
  store used before 1.0.0-beta.18 (`wallet_<masterFingerprint>`). Their
  copies stay on the server, unused. After upgrading, make a new backup.
  An explicit `vss` config is used as given.
- Each successful mutation (create UTXOs, send, issue, inflate, burn, receive, fail
  transfers, abort a prepared BTC transaction, refresh) queues one upload. It runs as its own task after the
  mutation, uploads only when the wallet changed or an upload is marked due,
  and a failure is logged (`logger.warn`) without failing anything.
  `destroy()` waits for it.
- **The SDK's VSS state.** rgb-lib-wasm has one "changed since the last
  backup" flag, and `exportBackup()` clears it too. So before an export of a
  changed wallet the SDK marks an upload due, as a new revision; the next
  upload (automatic or `backupToVss()`) is a full one, and it clears the mark
  only if no newer one came while it ran. The SDK also keeps the server
  version it last uploaded or restored per identity (`knownVersion`, read
  before and after a restore, which downloads the backup twice more;
  null if the version changes or cannot be read) and the error
  of the last failed upload. It is stored in IndexedDB (database
  `@utexo/rgb-sdk-web`, keyed like the wallet snapshot), with the identity
  named by a hash, not the key. A state that cannot be read counts as an
  upload due.
- Nothing is uploaded on `init()`: a restore may still run before the wallet
  connects.
- `backupToVss()` uploads now and returns the server version.
- `getVssBackupInfo()` reads the server state (rgb-lib-wasm downloads the
  whole backup for it): `backupExists`, `serverVersion`, `knownVersion`,
  `backupRequired` and `lastBackupError`. `backupRequired` is rgb-lib's
  flag, or an upload marked due, or no server copy, or a server version
  other than `knownVersion`.
- A watch-only wallet has no mnemonic, so it gets VSS only with `vss`.

## Restore from VSS

```ts
const wallet = new RgbLibWeb({
  network: 'utexo',
  mnemonic,
  dataDir: 'my-app',
});
await wallet.init(); // opened from IndexedDB, not online yet
await wallet.restoreFromVss(); // the VSS backup of this mnemonic, saved locally
await wallet.unlock(); // online
```

- `restoreFromVss()` runs only after `init()` and before the first
  connection (`unlock()` or any online call); later it rejects with
  `WALLET_INVALID_STATE`. To restore later, destroy the wallet, create it
  again and restore before `unlock()`.
- A wallet with local data (assets, transfers, UTXOs or transactions) is
  refused unless `{ overwrite: true }`, so a restore never wipes newer local
  state by accident.
- **Address reuse.** The backup carries the wallet's `reuseAddresses` and
  `reuseColoredAddresses`. When the config leaves them out and the backup
  has other values than the wallet `init()` opened, the engine reopens the
  wallet with the backup's values (under the same Web Lock, its snapshot set
  aside) and restores into it; if that fails, the old snapshot is put back
  and the wallet reopened as it was. A value the config gives is strict:
  another value is `WALLET_SETTING_MISMATCH` and nothing changes.
- **Unrestored backup.** On the first connection of a wallet that was empty
  before it (judged before the connect: its chain scan brings in the UTXOs of
  this mnemonic) and was not restored, the engine asks the server whether a
  backup exists. If one does, it belongs to this mnemonic from another
  device: the engine logs a warning and holds automatic uploads, so the first
  mutation does not replace it. `backupToVss()` lifts the hold and replaces the
  server copy on purpose.
- The core logger prints only errors by default. To see the VSS warnings
  (a held upload, a failed automatic backup), raise its level:
  `logger.setLevel(LogLevel.WARN)` from `@utexo/rgb-sdk-core`.

## Byte backup

`exportBackup()` works offline, including for watch-only wallets. It requires
a nonempty password.

```ts
const bytes = await wallet.exportBackup({ password }); // Uint8Array
await wallet.destroy();

const config = { network: 'utexo', mnemonic, dataDir: 'my-app' } as const;
await RgbLibWeb.restoreBackup({ bytes, password }, config);
const restored = await RgbLibWeb.create(config); // the restored wallet
```

`RgbLibWeb.restoreBackup({ bytes, password, overwrite? }, config)` is
static: rgb-lib-wasm 1.0.0-beta.8 restores a file only where no wallet is
saved, and opening a wallet saves it. Pass the config `create()` gets (the
wallet settings, keys and runtime options are read; nothing connects).

- **Where.** The wallet goes where `create(config)` opens it: rgb-lib-wasm's
  IndexedDB snapshot `<dataDir>/<masterFingerprint>` (`dataDir` default
  `:memory:`), and the SDK's state keyed by data directory, fingerprint and
  network. The same code computes both for `create()` and the restore.
- **Ownership.** The file is decrypted into a scratch location first and
  checked against the config: master fingerprint (from the mnemonic or the
  public keys), network, witness version and account keys. A mismatch is
  `INVALID_PARAMS` and nothing is written. Address reuse is checked only
  when the config gives it (`WALLET_SETTING_MISMATCH`); left out, the
  backup's values are kept and `create()` opens with them. The scratch copy
  is always deleted.
- **Existing wallet.** If the profile already has this wallet saved, the
  restore is `WALLET_INVALID_STATE` unless `overwrite: true`, which
  replaces only this wallet's snapshot, in one IndexedDB transaction.
  The saved wallet must also match the config. Use separate directories
  for different networks or witness versions with the same fingerprint. The restore holds the
  wallet's Web Lock: a wallet open in this or another tab is
  `WALLET_STORAGE_IN_USE` (destroy it first).
- **Errors.** A wrong password is `INVALID_PARAMS` ("Wrong backup
  password"). A damaged file, or one made with `@utexo/rgb-lib-wasm`
  1.0.0-beta.7 or older (which beta.8 cannot read), is `INVALID_PARAMS`
  with a message that says so. Empty bytes or a missing password are
  `INVALID_CONFIG`. Without IndexedDB (Node) it is
  `UNSUPPORTED_CAPABILITY`. The password is never in an error.
- **VSS.** A file is older than any later VSS backup, so a restored wallet
  must not replace one. Its SDK VSS state is reset: an upload is due, no
  server version is known (`knownVersion: null`), no error, and nothing
  from a wallet that was in the profile before. rgb-lib-wasm's restored
  wallet knows no server version either, so when the server has a copy
  every upload, automatic or `backupToVss()`, fails with a VSS version
  conflict and the server copy stays. `restoreFromVss({ overwrite: true })`
  (before `unlock()`) takes the server state, after which uploads work.
  When the server has no copy, the first upload creates one.
- The instance method `wallet.restoreBackup()` rejects with
  `UNSUPPORTED_CAPABILITY`; its message points here.
