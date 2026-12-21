// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "blindReceive"
};

export const samples = [
  {
    label: "receiver: blank blinded invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:~/~/~/bcrt:utxob:DhPMi2_q-oPWEGap-4Sk9Ort-wWaj9YF-iPX9x2Y-hdfWmEV-4enp6?expiry=1797604788&pk=3f45b6d973ed3152548982f66c2a0c7b2f2ff80fe7d14f974c72cef339ca6a1d&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:DhPMi2_q-oPWEGap-4Sk9Ort-wWaj9YF-iPX9x2Y-hdfWmEV-4enp6",
      expirationTimestamp: 1797604788n,
      batchTransferIdx: 1,
      publicKey: "3f45b6d973ed3152548982f66c2a0c7b2f2ff80fe7d14f974c72cef339ca6a1d",
      address: null,
    },
  },
  {
    label: "receiver: fail a pending receive",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A/RWhwUfTMpuP2Zfx1~j4nswCANGeJrYOqDcKelaMV4zU/aB/bcrt:utxob:TdvHp7Rf-Ui~S8wt-~8_QbII-MLcPYxB-dlF1CEl-dOs4B2E-yVlYy?assignment_name=assetOwner&expiry=1797687592&pk=a1f30e7d18f73f84956ff2b16e90fa835a7d66d7628348c24739336203da2b87&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:TdvHp7Rf-Ui~S8wt-~8_QbII-MLcPYxB-dlF1CEl-dOs4B2E-yVlYy",
      expirationTimestamp: 1797687592n,
      batchTransferIdx: 4,
      publicKey: "a1f30e7d18f73f84956ff2b16e90fa835a7d66d7628348c24739336203da2b87",
      address: null,
    },
  },
  {
    label: "receiver: invoice for a begun send",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:~/~/~/bcrt:utxob:EXoI9tcT-1hneiFz-_4R5UB2-n3xmhlS-r4RUECz-e34okMZ-SVlY_?expiry=1797604792&pk=946a78fe77498429ea376decbe7fbc8064113a7c4f0d7c4a04323ad95d3bf411&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:EXoI9tcT-1hneiFz-_4R5UB2-n3xmhlS-r4RUECz-e34okMZ-SVlY_",
      expirationTimestamp: 1797604792n,
      batchTransferIdx: 5,
      publicKey: "946a78fe77498429ea376decbe7fbc8064113a7c4f0d7c4a04323ad95d3bf411",
      address: null,
    },
  },
];
