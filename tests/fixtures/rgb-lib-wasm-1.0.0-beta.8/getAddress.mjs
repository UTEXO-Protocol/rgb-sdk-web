// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "getAddress"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"string"},
    value: "bcrt1pazuyz290jmp9zn03eqafqkuaysgs7l6e2dpprp0td5kyl6v0q44qfaw8mj",
  },
  {
    label: "sender: funded, colorable UTXOs",
    types: {"$":"string"},
    value: "bcrt1pcjrdrnfzxtcsp6uufarfsez88q4qs50pqqgw0gnkplcgvrstx0ns88w7sg",
  },
  {
    label: "receiver: funded receiver",
    types: {"$":"string"},
    value: "bcrt1pt7fkhxymf36vgxmkcunn7wds5q729adce2r0gjum9w5sktxrpm0qh7kg5g",
  },
  {
    label: "receiver: fail a pending receive",
    types: {"$":"string"},
    value: "bcrt1pxn8vpzr87gjvwx5msxu6y74q6jaeetwd3rmuamhdr6934elc7paq2ltm56",
  },
];
