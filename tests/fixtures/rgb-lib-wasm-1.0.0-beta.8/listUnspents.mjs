// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 0,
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 1,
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 2,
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 6,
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 0,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 7,
        },
        rgbAllocations: [
          {
            assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [
          {
            assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 2,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 5,
        },
        rgbAllocations: [
          {
            assetId: "rgb:r4cOUvVN-H2yfLuL-p1_V_~b-a5luo_h-Z~apRUv-G8cNzyI",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 3,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 4,
        },
        rgbAllocations: [
          {
            assetId: "rgb:r4cOUvVN-H2yfLuL-p1_V_~b-a5luo_h-Z~apRUv-G8cNzyI",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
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
            txid: "9a11ff85474d97d516f2a9ded540545983b3571b4c9b37c1748cfc7ee040f6a1",
            vout: 2,
          },
          btcAmount: 489n,
          colorable: true,
          exists: true,
          derivationIndex: 10,
        },
        rgbAllocations: [
          {
            assetId: "rgb:r4cOUvVN-H2yfLuL-p1_V_~b-a5luo_h-Z~apRUv-G8cNzyI",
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
            txid: "9a11ff85474d97d516f2a9ded540545983b3571b4c9b37c1748cfc7ee040f6a1",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 8,
        },
        rgbAllocations: [
          {
            assetId: "rgb:r4cOUvVN-H2yfLuL-p1_V_~b-a5luo_h-Z~apRUv-G8cNzyI",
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
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 6,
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 0,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 0,
        },
        rgbAllocations: [
          {
            assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 2,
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 3,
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 4,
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 6,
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 7,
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 8,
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
            txid: "d8aa7517998796d7b81d342691f391b59a74c946313d3525f1bc09f45f88e444",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 8,
        },
        rgbAllocations: [
          {
            assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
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
            txid: "1d203bf0809c26e0619090bee1fa64dd99ba7fdfae5e2c7917159552dba2c518",
            vout: 5,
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
