// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "blindReceive"
};

export const samples = [
  {
    label: "receiver: blank blinded invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:~/~/~/bcrt:utxob:EmHTtCGK-wzrSt1d-4Ckp3uv-qrDsHlk-o8uQ4m6-9jrrQ5R-RnZ2p?expiry=1797357998&pk=a5b1ffcdf9e109a546ac15403fdc10035eaa436cacaf23c210e01c5cbeef7051&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:EmHTtCGK-wzrSt1d-4Ckp3uv-qrDsHlk-o8uQ4m6-9jrrQ5R-RnZ2p",
      expirationTimestamp: 1797357998n,
      batchTransferIdx: 1,
      publicKey: "a5b1ffcdf9e109a546ac15403fdc10035eaa436cacaf23c210e01c5cbeef7051",
      address: null,
    },
  },
  {
    label: "receiver: fail a pending receive",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw/RWhwUfTMpuP2Zfx1~j4nswCANGeJrYOqDcKelaMV4zU/aB/bcrt:utxob:4xiZt~jc-pB5DEkB-uDHjb~4-RhWqN1I-Vs8TnBA-XGMS3jj-Nu7vp?assignment_name=assetOwner&expiry=1797440801&pk=193f6bb66600ddb0a28604177c36b3f0fb74811a4716c543802c05953afd0622&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:4xiZt~jc-pB5DEkB-uDHjb~4-RhWqN1I-Vs8TnBA-XGMS3jj-Nu7vp",
      expirationTimestamp: 1797440801n,
      batchTransferIdx: 4,
      publicKey: "193f6bb66600ddb0a28604177c36b3f0fb74811a4716c543802c05953afd0622",
      address: null,
    },
  },
];
