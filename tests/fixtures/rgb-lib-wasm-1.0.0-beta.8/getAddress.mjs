// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "getAddress"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"string"},
    value: "bcrt1pfj265fnjhksxryhpex8u27el0x7cwmmz5u2rtvna6cxl9lls72qq32s8lt",
  },
  {
    label: "sender: funded, colorable UTXOs",
    types: {"$":"string"},
    value: "bcrt1p2fsh7pm97wv4xhp6lf8q0psgswyznldcypw9ac5q8e6dwemmqq2q8m97pd",
  },
  {
    label: "receiver: funded receiver",
    types: {"$":"string"},
    value: "bcrt1pnpz6zgyw8adny34sf96hlc9whf69qthysd7yu8vcdkhfwmsp2nls2llrtr",
  },
  {
    label: "receiver: fail a pending receive",
    types: {"$":"string"},
    value: "bcrt1p987wpqdf57znextedfkdxm3uag6u97peura89ymffewzq86cmcxq79uzjw",
  },
];
