// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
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
