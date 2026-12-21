// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "getAddress"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"string"},
    value: "bcrt1pnh80m4u4sy3ugaj8rk2nmugt7djre3pt06nd3nt36v08528k336s7f4knl",
  },
  {
    label: "sender: funded, colorable UTXOs",
    types: {"$":"string"},
    value: "bcrt1pcysvzdt2uy9z3s8hs8m4dv2mcck84yzj4lzrvl7eq9zj3ppt7t8smhjkv6",
  },
  {
    label: "receiver: funded receiver",
    types: {"$":"string"},
    value: "bcrt1pa40wwjr620wtget5kwe3qn93ueqv6cvt0ucn2gznmymmhlxfp3rqxdrrkl",
  },
  {
    label: "receiver: invoice for a begun send",
    types: {"$":"string"},
    value: "bcrt1phr2kqdafqpmxeq5npzmr3nt3uyv7xnv6tee0s2sye242tevwsa7sff7pff",
  },
];
