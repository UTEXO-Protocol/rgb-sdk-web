// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "listUnspents"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"array"},
    value: [],
  },
  {
    label: "sender: funded, colorable UTXOs",
    types: {"$":"array","$[0]":"object","$[0].utxo":"object","$[0].utxo.outpoint":"object","$[0].utxo.outpoint.txid":"string","$[0].utxo.outpoint.vout":"number","$[0].utxo.btcAmount":"bigint","$[0].utxo.colorable":"boolean","$[0].utxo.exists":"boolean","$[0].utxo.derivationIndex":"number","$[0].rgbAllocations":"array","$[0].pendingBlinded":"number","$[1]":"object","$[1].utxo":"object","$[1].utxo.outpoint":"object","$[1].utxo.outpoint.txid":"string","$[1].utxo.outpoint.vout":"number","$[1].utxo.btcAmount":"bigint","$[1].utxo.colorable":"boolean","$[1].utxo.exists":"boolean","$[1].utxo.derivationIndex":"number","$[1].rgbAllocations":"array","$[1].pendingBlinded":"number","$[2]":"object","$[2].utxo":"object","$[2].utxo.outpoint":"object","$[2].utxo.outpoint.txid":"string","$[2].utxo.outpoint.vout":"number","$[2].utxo.btcAmount":"bigint","$[2].utxo.colorable":"boolean","$[2].utxo.exists":"boolean","$[2].utxo.derivationIndex":"number","$[2].rgbAllocations":"array","$[2].pendingBlinded":"number","$[3]":"object","$[3].utxo":"object","$[3].utxo.outpoint":"object","$[3].utxo.outpoint.txid":"string","$[3].utxo.outpoint.vout":"number","$[3].utxo.btcAmount":"bigint","$[3].utxo.colorable":"boolean","$[3].utxo.exists":"boolean","$[3].utxo.derivationIndex":"number","$[3].rgbAllocations":"array","$[3].pendingBlinded":"number","$[4]":"object","$[4].utxo":"object","$[4].utxo.outpoint":"object","$[4].utxo.outpoint.txid":"string","$[4].utxo.outpoint.vout":"number","$[4].utxo.btcAmount":"bigint","$[4].utxo.colorable":"boolean","$[4].utxo.exists":"boolean","$[4].utxo.derivationIndex":"number","$[4].rgbAllocations":"array","$[4].pendingBlinded":"number","$[5]":"object","$[5].utxo":"object","$[5].utxo.outpoint":"object","$[5].utxo.outpoint.txid":"string","$[5].utxo.outpoint.vout":"number","$[5].utxo.btcAmount":"bigint","$[5].utxo.colorable":"boolean","$[5].utxo.exists":"boolean","$[5].utxo.derivationIndex":"number","$[5].rgbAllocations":"array","$[5].pendingBlinded":"number","$[6]":"object","$[6].utxo":"object","$[6].utxo.outpoint":"object","$[6].utxo.outpoint.txid":"string","$[6].utxo.outpoint.vout":"number","$[6].utxo.btcAmount":"bigint","$[6].utxo.colorable":"boolean","$[6].utxo.exists":"boolean","$[6].utxo.derivationIndex":"number","$[6].rgbAllocations":"array","$[6].pendingBlinded":"number","$[7]":"object","$[7].utxo":"object","$[7].utxo.outpoint":"object","$[7].utxo.outpoint.txid":"string","$[7].utxo.outpoint.vout":"number","$[7].utxo.btcAmount":"bigint","$[7].utxo.colorable":"boolean","$[7].utxo.exists":"boolean","$[7].utxo.derivationIndex":"number","$[7].rgbAllocations":"array","$[7].pendingBlinded":"number","$[8]":"object","$[8].utxo":"object","$[8].utxo.outpoint":"object","$[8].utxo.outpoint.txid":"string","$[8].utxo.outpoint.vout":"number","$[8].utxo.btcAmount":"bigint","$[8].utxo.colorable":"boolean","$[8].utxo.exists":"boolean","$[8].utxo.derivationIndex":"number","$[8].rgbAllocations":"array","$[8].pendingBlinded":"number"},
    value: [
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 0,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 5,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 1,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 2,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 6,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 3,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 4,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 4,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 2,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 5,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 6,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 7,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 7,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 3,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 8,
          },
          btcAmount: 99991089n,
          colorable: false,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
    ],
  },
  {
    label: "sender: with NIA and IFA",
    types: {"$":"array","$[0]":"object","$[0].utxo":"object","$[0].utxo.outpoint":"object","$[0].utxo.outpoint.txid":"string","$[0].utxo.outpoint.vout":"number","$[0].utxo.btcAmount":"bigint","$[0].utxo.colorable":"boolean","$[0].utxo.exists":"boolean","$[0].utxo.derivationIndex":"number","$[0].rgbAllocations":"array","$[0].rgbAllocations[0]":"object","$[0].rgbAllocations[0].assetId":"string","$[0].rgbAllocations[0].assignment":"object","$[0].rgbAllocations[0].assignment.Fungible":"bigint","$[0].rgbAllocations[0].settled":"boolean","$[0].pendingBlinded":"number","$[1]":"object","$[1].utxo":"object","$[1].utxo.outpoint":"object","$[1].utxo.outpoint.txid":"string","$[1].utxo.outpoint.vout":"number","$[1].utxo.btcAmount":"bigint","$[1].utxo.colorable":"boolean","$[1].utxo.exists":"boolean","$[1].utxo.derivationIndex":"number","$[1].rgbAllocations":"array","$[1].rgbAllocations[0]":"object","$[1].rgbAllocations[0].assetId":"string","$[1].rgbAllocations[0].assignment":"object","$[1].rgbAllocations[0].assignment.Fungible":"bigint","$[1].rgbAllocations[0].settled":"boolean","$[1].pendingBlinded":"number","$[2]":"object","$[2].utxo":"object","$[2].utxo.outpoint":"object","$[2].utxo.outpoint.txid":"string","$[2].utxo.outpoint.vout":"number","$[2].utxo.btcAmount":"bigint","$[2].utxo.colorable":"boolean","$[2].utxo.exists":"boolean","$[2].utxo.derivationIndex":"number","$[2].rgbAllocations":"array","$[2].rgbAllocations[0]":"object","$[2].rgbAllocations[0].assetId":"string","$[2].rgbAllocations[0].assignment":"object","$[2].rgbAllocations[0].assignment.Fungible":"bigint","$[2].rgbAllocations[0].settled":"boolean","$[2].pendingBlinded":"number","$[3]":"object","$[3].utxo":"object","$[3].utxo.outpoint":"object","$[3].utxo.outpoint.txid":"string","$[3].utxo.outpoint.vout":"number","$[3].utxo.btcAmount":"bigint","$[3].utxo.colorable":"boolean","$[3].utxo.exists":"boolean","$[3].utxo.derivationIndex":"number","$[3].rgbAllocations":"array","$[3].rgbAllocations[0]":"object","$[3].rgbAllocations[0].assetId":"string","$[3].rgbAllocations[0].assignment":"object","$[3].rgbAllocations[0].assignment.InflationRight":"bigint","$[3].rgbAllocations[0].settled":"boolean","$[3].pendingBlinded":"number","$[4]":"object","$[4].utxo":"object","$[4].utxo.outpoint":"object","$[4].utxo.outpoint.txid":"string","$[4].utxo.outpoint.vout":"number","$[4].utxo.btcAmount":"bigint","$[4].utxo.colorable":"boolean","$[4].utxo.exists":"boolean","$[4].utxo.derivationIndex":"number","$[4].rgbAllocations":"array","$[4].pendingBlinded":"number","$[5]":"object","$[5].utxo":"object","$[5].utxo.outpoint":"object","$[5].utxo.outpoint.txid":"string","$[5].utxo.outpoint.vout":"number","$[5].utxo.btcAmount":"bigint","$[5].utxo.colorable":"boolean","$[5].utxo.exists":"boolean","$[5].utxo.derivationIndex":"number","$[5].rgbAllocations":"array","$[5].pendingBlinded":"number","$[6]":"object","$[6].utxo":"object","$[6].utxo.outpoint":"object","$[6].utxo.outpoint.txid":"string","$[6].utxo.outpoint.vout":"number","$[6].utxo.btcAmount":"bigint","$[6].utxo.colorable":"boolean","$[6].utxo.exists":"boolean","$[6].utxo.derivationIndex":"number","$[6].rgbAllocations":"array","$[6].pendingBlinded":"number","$[7]":"object","$[7].utxo":"object","$[7].utxo.outpoint":"object","$[7].utxo.outpoint.txid":"string","$[7].utxo.outpoint.vout":"number","$[7].utxo.btcAmount":"bigint","$[7].utxo.colorable":"boolean","$[7].utxo.exists":"boolean","$[7].utxo.derivationIndex":"number","$[7].rgbAllocations":"array","$[7].rgbAllocations[0]":"object","$[7].rgbAllocations[0].assetId":"string","$[7].rgbAllocations[0].assignment":"object","$[7].rgbAllocations[0].assignment.InflationRight":"bigint","$[7].rgbAllocations[0].settled":"boolean","$[7].pendingBlinded":"number","$[8]":"object","$[8].utxo":"object","$[8].utxo.outpoint":"object","$[8].utxo.outpoint.txid":"string","$[8].utxo.outpoint.vout":"number","$[8].utxo.btcAmount":"bigint","$[8].utxo.colorable":"boolean","$[8].utxo.exists":"boolean","$[8].utxo.derivationIndex":"number","$[8].rgbAllocations":"array","$[8].rgbAllocations[0]":"object","$[8].rgbAllocations[0].assetId":"string","$[8].rgbAllocations[0].assignment":"object","$[8].rgbAllocations[0].assignment.Fungible":"bigint","$[8].rgbAllocations[0].settled":"boolean","$[8].pendingBlinded":"number","$[9]":"object","$[9].utxo":"object","$[9].utxo.outpoint":"object","$[9].utxo.outpoint.txid":"string","$[9].utxo.outpoint.vout":"number","$[9].utxo.btcAmount":"bigint","$[9].utxo.colorable":"boolean","$[9].utxo.exists":"boolean","$[9].utxo.derivationIndex":"number","$[9].rgbAllocations":"array","$[9].pendingBlinded":"number"},
    value: [
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 0,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 5,
        },
        rgbAllocations: [
          {
            assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
            assignment: {
              Fungible: 1000n,
            },
            settled: true,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 1,
        },
        rgbAllocations: [
          {
            assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
            assignment: {
              Fungible: 500n,
            },
            settled: true,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 2,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 6,
        },
        rgbAllocations: [
          {
            assetId: "rgb:bLpAoePH-2ZJ8SNS-rcYO3tl-6TGh6BJ-a68Mhm0-b1tQFHE",
            assignment: {
              Fungible: 500n,
            },
            settled: true,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 3,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 4,
        },
        rgbAllocations: [
          {
            assetId: "rgb:bLpAoePH-2ZJ8SNS-rcYO3tl-6TGh6BJ-a68Mhm0-b1tQFHE",
            assignment: {
              InflationRight: 500n,
            },
            settled: true,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 4,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 2,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 5,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 6,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 7,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f3ae83cc3376ed068f40a75ac4ad4d482f34a298f18da31259adcda9c62a2c3d",
            vout: 2,
          },
          btcAmount: 489n,
          colorable: true,
          exists: true,
          derivationIndex: 10,
        },
        rgbAllocations: [
          {
            assetId: "rgb:bLpAoePH-2ZJ8SNS-rcYO3tl-6TGh6BJ-a68Mhm0-b1tQFHE",
            assignment: {
              InflationRight: 300n,
            },
            settled: false,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f3ae83cc3376ed068f40a75ac4ad4d482f34a298f18da31259adcda9c62a2c3d",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 8,
        },
        rgbAllocations: [
          {
            assetId: "rgb:bLpAoePH-2ZJ8SNS-rcYO3tl-6TGh6BJ-a68Mhm0-b1tQFHE",
            assignment: {
              Fungible: 200n,
            },
            settled: false,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
            vout: 8,
          },
          btcAmount: 99991089n,
          colorable: false,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
    ],
  },
  {
    label: "receiver: settled receives",
    types: {"$":"array","$[0]":"object","$[0].utxo":"object","$[0].utxo.outpoint":"object","$[0].utxo.outpoint.txid":"string","$[0].utxo.outpoint.vout":"number","$[0].utxo.btcAmount":"bigint","$[0].utxo.colorable":"boolean","$[0].utxo.exists":"boolean","$[0].utxo.derivationIndex":"number","$[0].rgbAllocations":"array","$[0].rgbAllocations[0]":"object","$[0].rgbAllocations[0].assetId":"string","$[0].rgbAllocations[0].assignment":"object","$[0].rgbAllocations[0].assignment.Fungible":"bigint","$[0].rgbAllocations[0].settled":"boolean","$[0].pendingBlinded":"number","$[1]":"object","$[1].utxo":"object","$[1].utxo.outpoint":"object","$[1].utxo.outpoint.txid":"string","$[1].utxo.outpoint.vout":"number","$[1].utxo.btcAmount":"bigint","$[1].utxo.colorable":"boolean","$[1].utxo.exists":"boolean","$[1].utxo.derivationIndex":"number","$[1].rgbAllocations":"array","$[1].pendingBlinded":"number","$[2]":"object","$[2].utxo":"object","$[2].utxo.outpoint":"object","$[2].utxo.outpoint.txid":"string","$[2].utxo.outpoint.vout":"number","$[2].utxo.btcAmount":"bigint","$[2].utxo.colorable":"boolean","$[2].utxo.exists":"boolean","$[2].utxo.derivationIndex":"number","$[2].rgbAllocations":"array","$[2].pendingBlinded":"number","$[3]":"object","$[3].utxo":"object","$[3].utxo.outpoint":"object","$[3].utxo.outpoint.txid":"string","$[3].utxo.outpoint.vout":"number","$[3].utxo.btcAmount":"bigint","$[3].utxo.colorable":"boolean","$[3].utxo.exists":"boolean","$[3].utxo.derivationIndex":"number","$[3].rgbAllocations":"array","$[3].pendingBlinded":"number","$[4]":"object","$[4].utxo":"object","$[4].utxo.outpoint":"object","$[4].utxo.outpoint.txid":"string","$[4].utxo.outpoint.vout":"number","$[4].utxo.btcAmount":"bigint","$[4].utxo.colorable":"boolean","$[4].utxo.exists":"boolean","$[4].utxo.derivationIndex":"number","$[4].rgbAllocations":"array","$[4].pendingBlinded":"number","$[5]":"object","$[5].utxo":"object","$[5].utxo.outpoint":"object","$[5].utxo.outpoint.txid":"string","$[5].utxo.outpoint.vout":"number","$[5].utxo.btcAmount":"bigint","$[5].utxo.colorable":"boolean","$[5].utxo.exists":"boolean","$[5].utxo.derivationIndex":"number","$[5].rgbAllocations":"array","$[5].pendingBlinded":"number","$[6]":"object","$[6].utxo":"object","$[6].utxo.outpoint":"object","$[6].utxo.outpoint.txid":"string","$[6].utxo.outpoint.vout":"number","$[6].utxo.btcAmount":"bigint","$[6].utxo.colorable":"boolean","$[6].utxo.exists":"boolean","$[6].utxo.derivationIndex":"number","$[6].rgbAllocations":"array","$[6].pendingBlinded":"number","$[7]":"object","$[7].utxo":"object","$[7].utxo.outpoint":"object","$[7].utxo.outpoint.txid":"string","$[7].utxo.outpoint.vout":"number","$[7].utxo.btcAmount":"bigint","$[7].utxo.colorable":"boolean","$[7].utxo.exists":"boolean","$[7].utxo.derivationIndex":"number","$[7].rgbAllocations":"array","$[7].pendingBlinded":"number","$[8]":"object","$[8].utxo":"object","$[8].utxo.outpoint":"object","$[8].utxo.outpoint.txid":"string","$[8].utxo.outpoint.vout":"number","$[8].utxo.btcAmount":"bigint","$[8].utxo.colorable":"boolean","$[8].utxo.exists":"boolean","$[8].utxo.derivationIndex":"number","$[8].rgbAllocations":"array","$[8].rgbAllocations[0]":"object","$[8].rgbAllocations[0].assetId":"string","$[8].rgbAllocations[0].assignment":"object","$[8].rgbAllocations[0].assignment.Fungible":"bigint","$[8].rgbAllocations[0].settled":"boolean","$[8].pendingBlinded":"number","$[9]":"object","$[9].utxo":"object","$[9].utxo.outpoint":"object","$[9].utxo.outpoint.txid":"string","$[9].utxo.outpoint.vout":"number","$[9].utxo.btcAmount":"bigint","$[9].utxo.colorable":"boolean","$[9].utxo.exists":"boolean","$[9].utxo.derivationIndex":"number","$[9].rgbAllocations":"array","$[9].pendingBlinded":"number"},
    value: [
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [
          {
            assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
            assignment: {
              Fungible: 100n,
            },
            settled: true,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 2,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 3,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 3,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 4,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 4,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 6,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 5,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 2,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 6,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 7,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 7,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 5,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 8,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 1,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "5ea7f21cbfed7a742e99e1eb4323577ccb8404ae26e6fbcead0d5e9689ff16e4",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 8,
        },
        rgbAllocations: [
          {
            assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
            assignment: {
              Fungible: 50n,
            },
            settled: true,
          },
        ],
        pendingBlinded: 0,
      },
      {
        utxo: {
          outpoint: {
            txid: "7e4d15ae9c2e13b097c60ad125128b6e1eb53616af8bd5a1ffca0444dbbbe01e",
            vout: 0,
          },
          btcAmount: 99991089n,
          colorable: false,
          exists: true,
          derivationIndex: 1,
        },
        rgbAllocations: [],
        pendingBlinded: 0,
      },
    ],
  },
];
