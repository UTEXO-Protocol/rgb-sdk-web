// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "issueAssetIfa"
};

export const samples = [
  {
    label: "sender: issue IFA",
    types: {"$":"object","$.assetId":"string","$.ticker":"string","$.name":"string","$.details":"null","$.precision":"number","$.initialSupply":"bigint","$.maxSupply":"bigint","$.knownCirculatingSupply":"bigint","$.timestamp":"bigint","$.addedAt":"bigint","$.balance":"object","$.balance.settled":"bigint","$.balance.future":"bigint","$.balance.spendable":"bigint","$.media":"null","$.rejectList":"null"},
    value: {
      assetId: "rgb:r4cOUvVN-H2yfLuL-p1_V_~b-a5luo_h-Z~apRUv-G8cNzyI",
      ticker: "CAPI",
      name: "Capture IFA",
      details: null,
      precision: 0,
      initialSupply: 500n,
      maxSupply: 1000n,
      knownCirculatingSupply: 500n,
      timestamp: 1797349304n,
      addedAt: 1797349304n,
      balance: {
        settled: 500n,
        future: 500n,
        spendable: 500n,
      },
      media: null,
      rejectList: null,
    },
  },
];
