// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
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
        txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: null,
      },
      {
        transactionType: "Incoming",
        txid: "f39accc21221acfffbaa6b43ff9d14d4a2bd41af1731b0c9ea4e40e715a5c8c6",
        received: 100000000n,
        sent: 0n,
        fee: 331n,
        confirmationTime: {
          height: 273,
          timestamp: 1797354393n,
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
        txid: "366a75b6a0cb00b64c1d61bbdb096d5018ae0139c751941639c387b08c5e039f",
        received: 489n,
        sent: 2000n,
        fee: 511n,
        confirmationTime: {
          height: 277,
          timestamp: 1797354399n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "8f58b7736e4fe6865d70f72c9477c1e882e597fe2e7c103b103d1375040f2045",
        received: 1489n,
        sent: 2000n,
        fee: 511n,
        confirmationTime: {
          height: 277,
          timestamp: 1797354399n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
        received: 691n,
        sent: 1000n,
        fee: 309n,
        confirmationTime: {
          height: 277,
          timestamp: 1797354399n,
        },
      },
      {
        transactionType: "CreateUtxos",
        txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 275,
          timestamp: 1797354396n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "f39accc21221acfffbaa6b43ff9d14d4a2bd41af1731b0c9ea4e40e715a5c8c6",
        received: 100000000n,
        sent: 0n,
        fee: 331n,
        confirmationTime: {
          height: 273,
          timestamp: 1797354393n,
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
        txid: "dc2178ea0a75581702a7689fdc0426265d4f36071616785b6a7afec91bdd1af7",
        received: 10000n,
        sent: 0n,
        fee: 309n,
        confirmationTime: null,
      },
      {
        transactionType: "RgbSend",
        txid: "366a75b6a0cb00b64c1d61bbdb096d5018ae0139c751941639c387b08c5e039f",
        received: 1000n,
        sent: 0n,
        fee: 511n,
        confirmationTime: {
          height: 277,
          timestamp: 1797354399n,
        },
      },
      {
        transactionType: "CreateUtxos",
        txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 277,
          timestamp: 1797354399n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "8329668385e976be6a098ad8e84c6936393027345423874507b3b68d7a1888cd",
        received: 100000000n,
        sent: 0n,
        fee: 331n,
        confirmationTime: {
          height: 275,
          timestamp: 1797354396n,
        },
      },
    ],
  },
];
