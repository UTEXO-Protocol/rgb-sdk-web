// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "refresh"
};

export const samples = [
  {
    label: "sender: settling",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"string","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"string","${1}.failure":"null","$<2>":"number","${2}":"object","${2}.updatedStatus":"string","${2}.failure":"null"},
    value: new Map([
      [5, {
        updatedStatus: "WaitingConfirmations",
        failure: null,
      }],
      [3, {
        updatedStatus: "Settled",
        failure: null,
      }],
      [4, {
        updatedStatus: "WaitingConfirmations",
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
  {
    label: "sender: settling",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"string","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"string","${1}.failure":"null"},
    value: new Map([
      [5, {
        updatedStatus: "Settled",
        failure: null,
      }],
      [4, {
        updatedStatus: "Settled",
        failure: null,
      }],
    ]),
  },
  {
    label: "receiver: pending receives",
    types: {"$":"map","$<0>":"number","${0}":"object","${0}.updatedStatus":"string","${0}.failure":"null","$<1>":"number","${1}":"object","${1}.updatedStatus":"string","${1}.failure":"null"},
    value: new Map([
      [1, {
        updatedStatus: "WaitingConfirmations",
        failure: null,
      }],
      [2, {
        updatedStatus: "WaitingConfirmations",
        failure: null,
      }],
    ]),
  },
];
