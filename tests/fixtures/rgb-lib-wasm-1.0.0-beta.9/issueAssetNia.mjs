// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "issueAssetNia"
};

export const samples = [
  {
    label: "sender: issue NIA",
    types: {"$":"object","$.assetId":"string","$.ticker":"string","$.name":"string","$.details":"null","$.precision":"number","$.issuedSupply":"bigint","$.timestamp":"bigint","$.addedAt":"bigint","$.balance":"object","$.balance.settled":"bigint","$.balance.future":"bigint","$.balance.spendable":"bigint","$.media":"null"},
    value: {
      assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
      ticker: "CAPN",
      name: "Capture NIA",
      details: null,
      precision: 2,
      issuedSupply: 1500n,
      timestamp: 1797601186n,
      addedAt: 1797601186n,
      balance: {
        settled: 1500n,
        future: 1500n,
        spendable: 1500n,
      },
      media: null,
    },
  },
];
