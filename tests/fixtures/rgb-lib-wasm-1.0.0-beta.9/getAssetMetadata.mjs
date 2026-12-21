// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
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
      timestamp: 1797601186n,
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
      timestamp: 1797601186n,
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
