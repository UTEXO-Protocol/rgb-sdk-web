// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "listTransactions"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"array"},
    value: [],
  },
  {
    label: "sender: funded, colorable UTXOs",
    types: {"$":"array","$[0]":"object","$[0].transactionType":"string","$[0].txid":"string","$[0].received":"bigint","$[0].sent":"bigint","$[0].fee":"bigint","$[0].confirmationTime":"null","$[1]":"object","$[1].transactionType":"string","$[1].txid":"string","$[1].received":"bigint","$[1].sent":"bigint","$[1].fee":"bigint","$[1].confirmationTime":"object","$[1].confirmationTime.height":"number","$[1].confirmationTime.timestamp":"bigint"},
    value: [
      {
        transactionType: "CreateUtxos",
        txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: null,
      },
      {
        transactionType: "Incoming",
        txid: "beb6de7d05fd2a0689e2e1c7f4bd720f196b8b4e13109dbd17a279fc097a89e3",
        received: 100000000n,
        sent: 0n,
        fee: 3100n,
        confirmationTime: {
          height: 126,
          timestamp: 1797349302n,
        },
      },
    ],
  },
  {
    label: "sender: settled sends",
    types: {"$":"array","$[0]":"object","$[0].transactionType":"string","$[0].txid":"string","$[0].received":"bigint","$[0].sent":"bigint","$[0].fee":"bigint","$[0].confirmationTime":"object","$[0].confirmationTime.height":"number","$[0].confirmationTime.timestamp":"bigint","$[1]":"object","$[1].transactionType":"string","$[1].txid":"string","$[1].received":"bigint","$[1].sent":"bigint","$[1].fee":"bigint","$[1].confirmationTime":"object","$[1].confirmationTime.height":"number","$[1].confirmationTime.timestamp":"bigint","$[2]":"object","$[2].transactionType":"string","$[2].txid":"string","$[2].received":"bigint","$[2].sent":"bigint","$[2].fee":"bigint","$[2].confirmationTime":"object","$[2].confirmationTime.height":"number","$[2].confirmationTime.timestamp":"bigint","$[3]":"object","$[3].transactionType":"string","$[3].txid":"string","$[3].received":"bigint","$[3].sent":"bigint","$[3].fee":"bigint","$[3].confirmationTime":"object","$[3].confirmationTime.height":"number","$[3].confirmationTime.timestamp":"bigint","$[4]":"object","$[4].transactionType":"string","$[4].txid":"string","$[4].received":"bigint","$[4].sent":"bigint","$[4].fee":"bigint","$[4].confirmationTime":"object","$[4].confirmationTime.height":"number","$[4].confirmationTime.timestamp":"bigint"},
    value: [
      {
        transactionType: "RgbSend",
        txid: "9a11ff85474d97d516f2a9ded540545983b3571b4c9b37c1748cfc7ee040f6a1",
        received: 1489n,
        sent: 2000n,
        fee: 511n,
        confirmationTime: {
          height: 132,
          timestamp: 1797349312n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "d8aa7517998796d7b81d342691f391b59a74c946313d3525f1bc09f45f88e444",
        received: 489n,
        sent: 2000n,
        fee: 511n,
        confirmationTime: {
          height: 132,
          timestamp: 1797349312n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "cf2ea41c55717412f367a5d9dd4a72c50fde94bc41494b03131ab7a98c23df0b",
        received: 691n,
        sent: 1000n,
        fee: 309n,
        confirmationTime: {
          height: 132,
          timestamp: 1797349312n,
        },
      },
      {
        transactionType: "CreateUtxos",
        txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 128,
          timestamp: 1797349305n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "beb6de7d05fd2a0689e2e1c7f4bd720f196b8b4e13109dbd17a279fc097a89e3",
        received: 100000000n,
        sent: 0n,
        fee: 3100n,
        confirmationTime: {
          height: 126,
          timestamp: 1797349302n,
        },
      },
    ],
  },
  {
    label: "receiver: after BTC receive",
    types: {"$":"array","$[0]":"object","$[0].transactionType":"string","$[0].txid":"string","$[0].received":"bigint","$[0].sent":"bigint","$[0].fee":"bigint","$[0].confirmationTime":"null","$[1]":"object","$[1].transactionType":"string","$[1].txid":"string","$[1].received":"bigint","$[1].sent":"bigint","$[1].fee":"bigint","$[1].confirmationTime":"object","$[1].confirmationTime.height":"number","$[1].confirmationTime.timestamp":"bigint","$[2]":"object","$[2].transactionType":"string","$[2].txid":"string","$[2].received":"bigint","$[2].sent":"bigint","$[2].fee":"bigint","$[2].confirmationTime":"object","$[2].confirmationTime.height":"number","$[2].confirmationTime.timestamp":"bigint","$[3]":"object","$[3].transactionType":"string","$[3].txid":"string","$[3].received":"bigint","$[3].sent":"bigint","$[3].fee":"bigint","$[3].confirmationTime":"object","$[3].confirmationTime.height":"number","$[3].confirmationTime.timestamp":"bigint"},
    value: [
      {
        transactionType: "Incoming",
        txid: "63a4eb5640d850f70520e42f0e1530b81489a8eae23f37a82de111a5ce5c0d82",
        received: 10000n,
        sent: 0n,
        fee: 309n,
        confirmationTime: null,
      },
      {
        transactionType: "RgbSend",
        txid: "d8aa7517998796d7b81d342691f391b59a74c946313d3525f1bc09f45f88e444",
        received: 1000n,
        sent: 0n,
        fee: 511n,
        confirmationTime: {
          height: 132,
          timestamp: 1797349312n,
        },
      },
      {
        transactionType: "CreateUtxos",
        txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 132,
          timestamp: 1797349312n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "bec113b111d1e7d810a17f61d8dc6611d3d0280283fcbcb51d3ab65517514497",
        received: 100000000n,
        sent: 0n,
        fee: 3100n,
        confirmationTime: {
          height: 128,
          timestamp: 1797349305n,
        },
      },
    ],
  },
];
