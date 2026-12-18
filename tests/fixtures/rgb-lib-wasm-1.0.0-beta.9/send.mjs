// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "send"
};

export const samples = [
  {
    label: "sender: send to blinded",
    types: {"$":"object","$.txid":"string","$.batchTransferIdx":"number","$.entropy":"bigint"},
    value: {
      txid: "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
      batchTransferIdx: 4,
      entropy: 12269046403045481683n,
    },
  },
  {
    label: "sender: send to witness",
    types: {"$":"object","$.txid":"string","$.batchTransferIdx":"number","$.entropy":"bigint"},
    value: {
      txid: "5ea7f21cbfed7a742e99e1eb4323577ccb8404ae26e6fbcead0d5e9689ff16e4",
      batchTransferIdx: 5,
      entropy: 17777150513769081844n,
    },
  },
];
