// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "getAssetBalance"
};

export const samples = [
  {
    label: "sender: with NIA and IFA",
    types: {"$":"object","$.settled":"bigint","$.future":"bigint","$.spendable":"bigint"},
    value: {
      settled: 1500n,
      future: 1500n,
      spendable: 1500n,
    },
  },
  {
    label: "sender: settled sends",
    types: {"$":"object","$.settled":"bigint","$.future":"bigint","$.spendable":"bigint"},
    value: {
      settled: 1350n,
      future: 1350n,
      spendable: 1350n,
    },
  },
  {
    label: "receiver: settled receives",
    types: {"$":"object","$.settled":"bigint","$.future":"bigint","$.spendable":"bigint"},
    value: {
      settled: 150n,
      future: 150n,
      spendable: 150n,
    },
  },
];
