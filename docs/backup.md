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
  `wallet_73c5da0a_utexo_taproot_web`), signing key from the mnemonic with
  the core helper. The key goes to the runtime only; it is not kept, logged
  or put in errors. Each network and witness version has its own store, and
  React Native's (`…_rn`) are apart: the backup formats differ.
- Before 1.0.0-beta.18 the store was `wallet_<masterFingerprint>` for every
  network and witness version. When the wallet's own store has no backup,
  `restoreFromVss()` restores from that one, and the check for an
  unrestored backup after the first connection looks there too.
- A wallet moves to the new store only when the backup in the old one is its
  own. Before its first automatic upload in a session, connected or not,
  while its new store is empty and the old one has a backup, it uploads
  there once; that write needs the version the wallet saw last. When it
  passes, the wallet uploads to its new store right away. If another
  device wrote a newer one (or the wallet never saw it), the write fails
  with a version conflict, the wallet logs a warning and holds automatic
  uploads: restore (`restoreFromVss({ overwrite: true })` before `unlock()`)
  or call `backupToVss()` to keep this wallet's state. If the check fails,
  that upload is skipped and the next one checks again. `init()` does not
  check: a restore may still run before any upload. Automatic uploads then
  go only to the new store. An explicit `vss` config has no such fallback.
- Each successful mutation (create UTXOs, send, issue, inflate, burn, receive, fail
  transfers, abort a prepared BTC transaction, refresh) queues one upload. It runs as its own task after the
  mutation, uploads only when the wallet changed, and a failure is logged
  (`logger.warn`) without failing anything. `destroy()` waits for it.
- Nothing is uploaded on `init()`: a restore may still run before the wallet
  connects.
- `backupToVss()` uploads now and returns the server version.
- `getVssBackupInfo()` reads the server state: `{ backupExists,
serverVersion, backupRequired, lastBackupError }`.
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

`exportBackup()` and `restoreBackup()` (`BackupExportApi` and
`BackupRestoreApi` from core) move an encrypted backup as bytes, with no
server.

- `exportBackup()` works offline, on any wallet, watch-only included.
- `restoreBackup()` follows the rules of `restoreFromVss()`: only between
  `init()` and the first connection, and `{ overwrite: true }` for a wallet
  with local data. The restored state is saved to IndexedDB before it
  resolves.
- A missing or empty password, or `bytes` that are not a nonempty
  `Uint8Array`, is `INVALID_CONFIG`. Damaged bytes are `INVALID_PARAMS`; a
  wrong password is `NATIVE_ERROR` ("Wrong password"). A failed restore
  changes nothing.
- A backup restores only with this engine; backups made by other engines do
  not open here.
- The `UTEXOWallet` facade forwards all backup methods.
