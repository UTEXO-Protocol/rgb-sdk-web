// A fake @utexo/rgb-lib-wasm (1.0.0-beta.8) module for RgbLibWeb tests. No
// WASM, no network.
// Values come back the way serde-wasm-bindgen builds them: u64 as BigInt,
// enums externally tagged, the refresh result as a Map. Errors are JS
// `Error`s with the variant in `code` and `name` (`rgbLibError`).

export const KEYS = {
  mnemonic: 'abandon '.repeat(11) + 'about',
  accountXpubVanilla: 'tpubVanillaFake',
  accountXpubColored: 'tpubColoredFake',
  masterFingerprint: 'a1b2c3d4',
};

export const ASSET_ID = 'rgb:fake-asset';
export const TXID = 'ab'.repeat(32);

const balance = (n = 10n) => ({ settled: n, future: n, spendable: n });

/**
 * An error as the beta.8 binding throws it: `message` is rgb-lib's text,
 * `name` and `code` the variant, the other properties its fields (camelCase).
 */
export function rgbLibError(code, message, fields = {}) {
  const error = new Error(message);
  error.name = code;
  error.code = code;
  Object.assign(error, fields);
  return error;
}

function keyHex(key) {
  if (!(key instanceof Uint8Array) || key.length !== 32)
    throw new TypeError('configureVssBackup takes the key as 32 bytes');
  return Buffer.from(key).toString('hex');
}

/**
 * `overrides` replaces wallet methods by name, and the module's
 * `checkIndexerUrl`, `inspectConsignment` and `validateConsignment`; `invoice` sets what
 * `Invoice#invoiceData()` returns.
 */
export function createFakeRuntime({ overrides: all = {}, invoice } = {}) {
  const {
    checkIndexerUrl = async () => 'Esplora',
    inspectConsignment = () => {
      throw new Error('inspectConsignment is not faked');
    },
    validateConsignment = async () => {
      throw new Error('validateConsignment is not faked');
    },
    ...overrides
  } = all;
  const calls = [];
  let busy = false;
  const record = (name, args) => calls.push({ name, args });

  const methods = {
    free: () => undefined,
    flush: async () => undefined,
    goOnline: async () => ({ id: 1n, indexerUrl: 'http://esplora' }),
    sync: async () => undefined,
    getAddress: () => 'bcrt1qfake',
    getBtcBalance: async () => ({
      vanilla: balance(5n),
      colored: balance(7n),
    }),
    getAssetBalance: () => balance(),
    listAssets: () => ({
      nia: [
        {
          assetId: ASSET_ID,
          ticker: 'FAKE',
          name: 'Fake',
          details: null,
          precision: 0,
          issuedSupply: 1000n,
          timestamp: 1700000000n,
          addedAt: 1700000001n,
          balance: balance(1000n),
          media: null,
        },
      ],
      uda: null,
      cfa: null,
      ifa: null,
      bfa: [],
    }),
    listUnspents: async () => [
      {
        utxo: {
          outpoint: { txid: TXID, vout: 0 },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [
          { assetId: ASSET_ID, assignment: { Fungible: 10n }, settled: true },
        ],
        pendingBlinded: 0,
      },
    ],
    listTransactions: async () => [
      {
        transactionType: 'CreateUtxos',
        txid: TXID,
        received: 1n,
        sent: 2n,
        fee: 3n,
        confirmationTime: { height: 100, timestamp: 1700000000n },
      },
    ],
    listTransfers: () => [
      {
        idx: 1,
        batchTransferIdx: 1,
        createdAt: 1700000000n,
        updatedAt: 1700000001n,
        status: 'Settled',
        requestedAssignment: { Fungible: 10n },
        receiveAmountPolicy: null,
        assignments: [{ Fungible: 10n }],
        kind: 'Send',
        txid: TXID,
        recipientId: null,
        receiveUtxo: null,
        changeUtxos: [{ txid: TXID, vout: 1 }],
        expirationTimestamp: 1700003600n,
        transportEndpoints: [
          { endpoint: 'rpc://proxy', transportType: 'JsonRpc', used: true },
        ],
        senderTransportEndpoint: null,
        invoiceString: null,
        psbt: null,
        burnReason: null,
      },
    ],
    issueAssetNia: (ticker, name, precision, amounts) => ({
      assetId: ASSET_ID,
      ticker,
      name,
      details: null,
      precision,
      issuedSupply: amounts.reduce((a, b) => a + b, 0n),
      timestamp: 1n,
      addedAt: 1n,
      balance: balance(),
      media: null,
    }),
    issueAssetIfa: (
      ticker,
      name,
      precision,
      amounts,
      inflationAmounts,
      rejectListUrl
    ) => {
      const initial = amounts.reduce((a, b) => a + b, 0n);
      return {
        assetId: ASSET_ID,
        ticker,
        name,
        details: null,
        precision,
        initialSupply: initial,
        maxSupply: initial + inflationAmounts.reduce((a, b) => a + b, 0n),
        knownCirculatingSupply: initial,
        timestamp: 1n,
        addedAt: 1n,
        balance: balance(initial),
        media: null,
        rejectList: rejectListUrl ? { Url: rejectListUrl } : null,
      };
    },
    blindReceive: async (...args) => ({
      invoice: 'rgb:invoice',
      recipientId: 'utxob:fake',
      expirationTimestamp: args[4],
      batchTransferIdx: 4,
      publicKey: 'pk',
      address: null,
    }),
    witnessReceive: async (...args) => ({
      invoice: 'rgb:invoice',
      recipientId: 'bcrt:fake',
      expirationTimestamp: args[4],
      batchTransferIdx: 5,
      publicKey: 'pk',
      address: 'bcrt1qwitness',
    }),
    createUtxosBegin: async () => 'psbt-utxos',
    createUtxosEnd: async () => 3,
    sendBtcBegin: async () => 'psbt-btc',
    sendBtcEnd: async () => TXID,
    listPendingVanillaTxs: () => [{ txid: TXID, type: 'SendBtc' }],
    abortPendingVanillaTx: async () => undefined,
    sendBegin: async () => ({
      psbt: 'psbt-send',
      batchTransferIdx: 9,
      details: {},
    }),
    sendEnd: async () => ({ txid: TXID, batchTransferIdx: 9, entropy: 7n }),
    inflateBegin: async () => ({
      psbt: 'psbt-inflate',
      batchTransferIdx: 2,
      details: { fascia: [], minConfirmations: 1, entropy: 1n },
    }),
    inflateEnd: async () => ({ txid: TXID, batchTransferIdx: 2, entropy: 1n }),
    burnBegin: async () => ({
      psbt: 'psbt-burn',
      batchTransferIdx: 4,
      details: { fascia: {}, minConfirmations: 1, entropy: 5n },
    }),
    burnEnd: async () => ({ txid: TXID, batchTransferIdx: 4, entropy: 5n }),
    signPsbt: (psbt) => `signed:${psbt}`,
    refresh: async () =>
      new Map([
        [1, { updatedStatus: 'Settled', failure: null }],
        [
          2,
          {
            updatedStatus: null,
            failure: rgbLibError('InvalidInvoice', 'Invalid invoice: x', {
              details: 'x',
            }),
          },
        ],
      ]),
    failTransfers: async () => true,
    getReceivedMint: () => [],
    getConsignment: () => new Uint8Array([1, 2, 3, 250]),
    getAssetMetadata: () => ({
      assetSchema: 'Ifa',
      initialSupply: 100n,
      maxSupply: 2n ** 64n - 1n,
      knownCirculatingSupply: 100n,
      timestamp: 1700000000n,
      name: 'Inflatable',
      precision: 2,
      ticker: 'IFA',
      details: null,
      token: null,
      bridgeLocation: null,
      rejectList: { Url: 'https://reject.example' },
      linkedFromContract: null,
      linkedToContract: null,
    }),
    getFeeEstimation: async () => 1.2,
    configureVssBackup: () => undefined,
    disableBackupStore: () => undefined,
    backupToStore: async () => 3n,
    ensureInitialBackup: async () => 4n,
    backupInfo: () => false,
    backup: (password) => new TextEncoder().encode(`backup:${password}`),
    restoreFromStore: async () => undefined,
    backupStoreInfo: async () => ({
      backupExists: false,
      serverVersion: null,
      backupRequired: true,
      lastBackupError: null,
    }),
    ...overrides,
  };

  const wallet = {};
  for (const [name, fn] of Object.entries(methods)) {
    wallet[name] = (...given) => {
      // beta.8 takes the VSS signing key as 32 bytes; the caller zeroes them
      // after the call. Tests see the key as hex, as they configure it.
      const args =
        name === 'configureVssBackup'
          ? [...given.slice(0, 2), keyHex(given[2])]
          : given;
      record(name, args);
      // The real wallet panics on overlapping calls (RefCell); so does this one.
      if (busy) throw new Error(`overlapping call: ${name}`);
      const result = fn(...args);
      if (result instanceof Promise) {
        busy = true;
        return result.finally(() => {
          busy = false;
        });
      }
      return result;
    };
  }

  const runtime = {
    calls,
    wallet,
    Wallet: {
      // Recorded as [WalletData, SinglesigKeys].
      create: async (data, keys) => {
        record('create', [data, keys]);
        // rgb-lib's rule (src/wallet/offline.rs Wallet::new).
        const reckless = data.supportedSchemas.find((s) => s !== 'Nia');
        if (
          data.bitcoinNetwork === 'Mainnet' &&
          reckless &&
          !data.allowRecklessSchemas
        )
          throw rgbLibError(
            'CannotUseSchemaOnMainnet',
            `Cannot use ${reckless} schema on mainnet`,
            { assetSchema: reckless }
          );
        return wallet;
      },
    },
    Invoice: class {
      constructor(value) {
        record('Invoice', [value]);
        this.value = value;
      }
      invoiceData() {
        return invoice;
      }
      free() {}
    },
    restoreKeys: (network, mnemonic, witnessVersion) => {
      record('restoreKeys', [network, mnemonic, witnessVersion]);
      return { ...KEYS, mnemonic, witnessVersion };
    },
    checkIndexerUrl: (url, network) => {
      record('checkIndexerUrl', [url, network]);
      return checkIndexerUrl(url, network);
    },
    inspectConsignment: (bytes, bundleFilter) => {
      record('inspectConsignment', [bytes, bundleFilter]);
      return inspectConsignment(bytes, bundleFilter);
    },
    validateConsignment: async (...args) => {
      record('validateConsignment', args);
      return validateConsignment(...args);
    },
  };
  return runtime;
}
