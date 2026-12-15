// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "refresh"
};

export const samples = [
  {
    label: "sender: settling",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"string","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"string","${1}.failure":"null","$<2>":"number","${2}":"object","${2}.updatedStatus":"null","${2}.failure":"null"},
    value: new Map([
      [4, {
        updatedStatus: "WaitingConfirmations",
        failure: null,
      }],
      [5, {
        updatedStatus: "WaitingConfirmations",
        failure: null,
      }],
      [3, {
        updatedStatus: null,
        failure: null,
      }],
    ]),
  },
  {
    label: "sender: settling",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"null","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"null","${1}.failure":"null","$<2>":"number","${2}":"object","${2}.updatedStatus":"null","${2}.failure":"null"},
    value: new Map([
      [5, {
        updatedStatus: null,
        failure: null,
      }],
      [4, {
        updatedStatus: null,
        failure: null,
      }],
      [3, {
        updatedStatus: null,
        failure: null,
      }],
    ]),
  },
  {
    label: "sender: settling",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"string","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"string","${1}.failure":"null","$<2>":"number","${2}":"object","${2}.updatedStatus":"string","${2}.failure":"null"},
    value: new Map([
      [3, {
        updatedStatus: "Settled",
        failure: null,
      }],
      [4, {
        updatedStatus: "Settled",
        failure: null,
      }],
      [5, {
        updatedStatus: "Settled",
        failure: null,
      }],
    ]),
  },
  {
    label: "receiver: settling",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"null","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"null","${1}.failure":"null"},
    value: new Map([
      [1, {
        updatedStatus: null,
        failure: null,
      }],
      [2, {
        updatedStatus: null,
        failure: null,
      }],
    ]),
  },
];
