// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "invoiceData"
};

export const samples = [
  {
    label: "sender: send to blinded",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:utxob:1LhW4qtL-o9FHLvr-W4rMvah-NAsHksa-3klgG5j-dCUqxho-kBQX0",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797352907n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "77898ed923f8e1611917049d0b2c7b4d44080c567a2567c636d653bf1edfdf60",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: decode named invoice",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"string","$.assetId":"string","$.assignment":"object","$.assignment.Fungible":"bigint","$.assignmentName":"string","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:wvout:Be7muGoL-wAPpDhP-Q0eIVgr-Vm6NQiI-h4Pw7Tx-TvjV9V0-wpcjIvA",
      assetSchema: "Nia",
      assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
      assignment: {
        Fungible: 7n,
      },
      assignmentName: "assetOwner",
      network: "Regtest",
      expirationTimestamp: 1797435713n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "6caefba8d5da549bb915ce2549d9e2140b517fe51da87338a4474420ba3df816",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: send to witness",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:wvout:BfFKqxrl-~9CM2V3-4H11mxk-dDVPrpP-u7~yfij-VuSthyr-XsDY2vA",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797352907n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "993fd4dfdeb49fd7d2837d3cf659509221b5e4351d99a8a77bfcf92f1308c6d6",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
];
