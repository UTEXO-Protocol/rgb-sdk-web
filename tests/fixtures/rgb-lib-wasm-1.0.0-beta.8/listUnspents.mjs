// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 1,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 2,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 3,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 5,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 6,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 7,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 8,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 4,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 0,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 5,
        },
        rgbAllocations: [
          {
            assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 2,
        },
        rgbAllocations: [
          {
            assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 2,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 7,
        },
        rgbAllocations: [
          {
            assetId: "rgb:z2uvn6qJ-~MEiEt0-jQxYXBu-08O9~Hp-_YpzQBD-pcbfDGg",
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 3,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 6,
        },
        rgbAllocations: [
          {
            assetId: "rgb:z2uvn6qJ-~MEiEt0-jQxYXBu-08O9~Hp-_YpzQBD-pcbfDGg",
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 5,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 6,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 7,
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
            txid: "8f58b7736e4fe6865d70f72c9477c1e882e597fe2e7c103b103d1375040f2045",
            vout: 2,
          },
          btcAmount: 489n,
          colorable: true,
          exists: true,
          derivationIndex: 10,
        },
        rgbAllocations: [
          {
            assetId: "rgb:z2uvn6qJ-~MEiEt0-jQxYXBu-08O9~Hp-_YpzQBD-pcbfDGg",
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
            txid: "8f58b7736e4fe6865d70f72c9477c1e882e597fe2e7c103b103d1375040f2045",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 8,
        },
        rgbAllocations: [
          {
            assetId: "rgb:z2uvn6qJ-~MEiEt0-jQxYXBu-08O9~Hp-_YpzQBD-pcbfDGg",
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 4,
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 5,
        },
        rgbAllocations: [
          {
            assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
            vout: 2,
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
            vout: 4,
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
            vout: 5,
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
            vout: 7,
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
            vout: 8,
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
            txid: "366a75b6a0cb00b64c1d61bbdb096d5018ae0139c751941639c387b08c5e039f",
            vout: 1,
          },
          btcAmount: 1000n,
          colorable: true,
          exists: true,
          derivationIndex: 8,
        },
        rgbAllocations: [
          {
            assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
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
            txid: "30075323d498fe0e840524dfd59e20c382ae0ec7cf4a6d47f42481d510db549e",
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
