// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "getBtcBalance"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"object","$.vanilla":"object","$.vanilla.settled":"bigint","$.vanilla.future":"bigint","$.vanilla.spendable":"bigint","$.colored":"object","$.colored.settled":"bigint","$.colored.future":"bigint","$.colored.spendable":"bigint"},
    value: {
      vanilla: {
        settled: 0n,
        future: 0n,
        spendable: 0n,
      },
      colored: {
        settled: 0n,
        future: 0n,
        spendable: 0n,
      },
    },
  },
  {
    label: "sender: funded, colorable UTXOs",
    types: {"$":"object","$.vanilla":"object","$.vanilla.settled":"bigint","$.vanilla.future":"bigint","$.vanilla.spendable":"bigint","$.colored":"object","$.colored.settled":"bigint","$.colored.future":"bigint","$.colored.spendable":"bigint"},
    value: {
      vanilla: {
        settled: 0n,
        future: 99991089n,
        spendable: 99991089n,
      },
      colored: {
        settled: 0n,
        future: 8000n,
        spendable: 8000n,
      },
    },
  },
  {
    label: "receiver: after BTC receive",
    types: {"$":"object","$.vanilla":"object","$.vanilla.settled":"bigint","$.vanilla.future":"bigint","$.vanilla.spendable":"bigint","$.colored":"object","$.colored.settled":"bigint","$.colored.future":"bigint","$.colored.spendable":"bigint"},
    value: {
      vanilla: {
        settled: 99991089n,
        future: 100001089n,
        spendable: 100001089n,
      },
      colored: {
        settled: 9000n,
        future: 9000n,
        spendable: 9000n,
      },
    },
  },
];
