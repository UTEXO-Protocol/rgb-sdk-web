// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "invoiceData"
};

export const samples = [
  {
    label: "sender: send to blinded",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:utxob:EmHTtCGK-wzrSt1d-4Ckp3uv-qrDsHlk-o8uQ4m6-9jrrQ5R-RnZ2p",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797357998n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "a5b1ffcdf9e109a546ac15403fdc10035eaa436cacaf23c210e01c5cbeef7051",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: decode named invoice",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"string","$.assetId":"string","$.assignment":"object","$.assignment.Fungible":"bigint","$.assignmentName":"string","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:wvout:Bc2_9~eS-ceAuCE9-mpa2VtX-LihopwI-wa7RdnA-V2G5zKY-JW0VFwQ",
      assetSchema: "Nia",
      assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
      assignment: {
        Fungible: 7n,
      },
      assignmentName: "assetOwner",
      network: "Regtest",
      expirationTimestamp: 1797440801n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "74190e0b5391c01aeeee756cd7fd1f22d968a9531fe75800342728482f490fd2",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: send to witness",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:wvout:BeylGG2f-HGQYW6l-FfAapf8-cNuesKN-s6TDCGP-JRBlBtX-Z9MLCbQ",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797357998n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "5e13b7b4c8ad0685d3c73411853d3ab9985b0cc0c697392ae894da74e4a92e7f",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
];
