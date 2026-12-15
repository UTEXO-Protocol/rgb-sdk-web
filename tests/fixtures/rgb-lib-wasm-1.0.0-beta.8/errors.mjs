// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "(rejections)"
};

export const samples = [
  {
    "method": "getAssetBalance",
    "label": "sender: empty wallet",
    "error": "Asset with id rgb:unknown-asset not found",
    "errorKind": "Error"
  },
  {
    "method": "getFeeEstimation",
    "label": "sender: empty wallet",
    "error": "Internal error: esplora map doesn't contain the expected keys",
    "errorKind": "Error"
  },
  {
    "method": "getAssetMetadata",
    "label": "sender: with NIA and IFA",
    "error": "Asset with id rgb:unknown-asset not found",
    "errorKind": "Error"
  },
  {
    "method": "sendBtcBegin",
    "label": "sender: invalid input rejected by the runtime",
    "error": "Address error: base58 error",
    "errorKind": "Error"
  },
  {
    "method": "inspectConsignment",
    "label": "receiver: received NIA consignment",
    "error": "Invalid consignment",
    "errorKind": "Error"
  }
];
