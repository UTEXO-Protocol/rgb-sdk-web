// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "issueAssetNia"
};

export const samples = [
  {
    label: "sender: issue NIA",
    types: {"$":"object","$.assetId":"string","$.ticker":"string","$.name":"string","$.details":"null","$.precision":"number","$.issuedSupply":"bigint","$.timestamp":"bigint","$.addedAt":"bigint","$.balance":"object","$.balance.settled":"bigint","$.balance.future":"bigint","$.balance.spendable":"bigint","$.media":"null"},
    value: {
      assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
      ticker: "CAPN",
      name: "Capture NIA",
      details: null,
      precision: 2,
      issuedSupply: 1500n,
      timestamp: 1797354395n,
      addedAt: 1797354395n,
      balance: {
        settled: 1500n,
        future: 1500n,
        spendable: 1500n,
      },
      media: null,
    },
  },
];
