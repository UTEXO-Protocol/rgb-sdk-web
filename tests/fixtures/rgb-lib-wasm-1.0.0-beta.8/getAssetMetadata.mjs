// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "getAssetMetadata"
};

export const samples = [
  {
    label: "sender: with NIA and IFA",
    types: {"$":"object","$.assetSchema":"string","$.initialSupply":"bigint","$.maxSupply":"bigint","$.knownCirculatingSupply":"bigint","$.timestamp":"bigint","$.name":"string","$.precision":"number","$.ticker":"string","$.details":"null","$.token":"null","$.bridgeLocation":"null","$.rejectList":"null","$.linkedFromContract":"null","$.linkedToContract":"null"},
    value: {
      assetSchema: "Nia",
      initialSupply: 1500n,
      maxSupply: 1500n,
      knownCirculatingSupply: 1500n,
      timestamp: 1797349304n,
      name: "Capture NIA",
      precision: 2,
      ticker: "CAPN",
      details: null,
      token: null,
      bridgeLocation: null,
      rejectList: null,
      linkedFromContract: null,
      linkedToContract: null,
    },
  },
  {
    label: "sender: with NIA and IFA",
    types: {"$":"object","$.assetSchema":"string","$.initialSupply":"bigint","$.maxSupply":"bigint","$.knownCirculatingSupply":"bigint","$.timestamp":"bigint","$.name":"string","$.precision":"number","$.ticker":"string","$.details":"null","$.token":"null","$.bridgeLocation":"null","$.rejectList":"null","$.linkedFromContract":"null","$.linkedToContract":"null"},
    value: {
      assetSchema: "Ifa",
      initialSupply: 500n,
      maxSupply: 1000n,
      knownCirculatingSupply: 700n,
      timestamp: 1797349304n,
      name: "Capture IFA",
      precision: 0,
      ticker: "CAPI",
      details: null,
      token: null,
      bridgeLocation: null,
      rejectList: null,
      linkedFromContract: null,
      linkedToContract: null,
    },
  },
];
