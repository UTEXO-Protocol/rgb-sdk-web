// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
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
    types: {"$":"array","$[0]":"object","$[0].transactionType":"string","$[0].txid":"string","$[0].received":"bigint","$[0].sent":"bigint","$[0].fee":"bigint","$[0].confirmationTime":"object","$[0].confirmationTime.height":"number","$[0].confirmationTime.timestamp":"bigint","$[1]":"object","$[1].transactionType":"string","$[1].txid":"string","$[1].received":"bigint","$[1].sent":"bigint","$[1].fee":"bigint","$[1].confirmationTime":"object","$[1].confirmationTime.height":"number","$[1].confirmationTime.timestamp":"bigint"},
    value: [
      {
        transactionType: "CreateUtxos",
        txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 1606,
          timestamp: 1797601185n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "76a5e62599d59462aea36f444bec24b5eef5ab0a0a60d5e4081d41329a4caae0",
        received: 100000000n,
        sent: 0n,
        fee: 602n,
        confirmationTime: {
          height: 1605,
          timestamp: 1797601184n,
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
        txid: "5ea7f21cbfed7a742e99e1eb4323577ccb8404ae26e6fbcead0d5e9689ff16e4",
        received: 489n,
        sent: 2000n,
        fee: 511n,
        confirmationTime: {
          height: 1610,
          timestamp: 1797601191n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
        received: 691n,
        sent: 1000n,
        fee: 309n,
        confirmationTime: {
          height: 1610,
          timestamp: 1797601191n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "f3ae83cc3376ed068f40a75ac4ad4d482f34a298f18da31259adcda9c62a2c3d",
        received: 1489n,
        sent: 2000n,
        fee: 511n,
        confirmationTime: {
          height: 1609,
          timestamp: 1797601189n,
        },
      },
      {
        transactionType: "CreateUtxos",
        txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 1606,
          timestamp: 1797601185n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "76a5e62599d59462aea36f444bec24b5eef5ab0a0a60d5e4081d41329a4caae0",
        received: 100000000n,
        sent: 0n,
        fee: 602n,
        confirmationTime: {
          height: 1605,
          timestamp: 1797601184n,
        },
      },
    ],
  },
  {
    label: "receiver: after BTC receive",
    types: {"$":"array","$[0]":"object","$[0].transactionType":"string","$[0].txid":"string","$[0].received":"bigint","$[0].sent":"bigint","$[0].fee":"bigint","$[0].confirmationTime":"object","$[0].confirmationTime.height":"number","$[0].confirmationTime.timestamp":"bigint","$[1]":"object","$[1].transactionType":"string","$[1].txid":"string","$[1].received":"bigint","$[1].sent":"bigint","$[1].fee":"bigint","$[1].confirmationTime":"object","$[1].confirmationTime.height":"number","$[1].confirmationTime.timestamp":"bigint","$[2]":"object","$[2].transactionType":"string","$[2].txid":"string","$[2].received":"bigint","$[2].sent":"bigint","$[2].fee":"bigint","$[2].confirmationTime":"object","$[2].confirmationTime.height":"number","$[2].confirmationTime.timestamp":"bigint","$[3]":"object","$[3].transactionType":"string","$[3].txid":"string","$[3].received":"bigint","$[3].sent":"bigint","$[3].fee":"bigint","$[3].confirmationTime":"object","$[3].confirmationTime.height":"number","$[3].confirmationTime.timestamp":"bigint"},
    value: [
      {
        transactionType: "Incoming",
        txid: "ee328f4087acf632d6a7a85a690c5ff2127b0587ee8d9f7b766275fcb284d7b1",
        received: 10000n,
        sent: 0n,
        fee: 309n,
        confirmationTime: {
          height: 1611,
          timestamp: 1797601193n,
        },
      },
      {
        transactionType: "RgbSend",
        txid: "5ea7f21cbfed7a742e99e1eb4323577ccb8404ae26e6fbcead0d5e9689ff16e4",
        received: 1000n,
        sent: 0n,
        fee: 511n,
        confirmationTime: {
          height: 1610,
          timestamp: 1797601191n,
        },
      },
      {
        transactionType: "CreateUtxos",
        txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
        received: 99999089n,
        sent: 100000000n,
        fee: 911n,
        confirmationTime: {
          height: 1609,
          timestamp: 1797601189n,
        },
      },
      {
        transactionType: "Incoming",
        txid: "d92b1c2edb7c01b5a2af532c67cdb57e0ee70a6ce5bccb7156ffcfdbe8a2bfc3",
        received: 100000000n,
        sent: 0n,
        fee: 602n,
        confirmationTime: {
          height: 1607,
          timestamp: 1797601186n,
        },
      },
    ],
  },
];
