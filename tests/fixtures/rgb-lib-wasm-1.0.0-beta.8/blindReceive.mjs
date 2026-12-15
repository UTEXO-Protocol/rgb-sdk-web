// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "blindReceive"
};

export const samples = [
  {
    label: "receiver: blank blinded invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:~/~/~/bcrt:utxob:1LhW4qtL-o9FHLvr-W4rMvah-NAsHksa-3klgG5j-dCUqxho-kBQX0?expiry=1797352907&pk=77898ed923f8e1611917049d0b2c7b4d44080c567a2567c636d653bf1edfdf60&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:1LhW4qtL-o9FHLvr-W4rMvah-NAsHksa-3klgG5j-dCUqxho-kBQX0",
      expirationTimestamp: 1797352907n,
      batchTransferIdx: 1,
      publicKey: "77898ed923f8e1611917049d0b2c7b4d44080c567a2567c636d653bf1edfdf60",
      address: null,
    },
  },
  {
    label: "receiver: fail a pending receive",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"null"},
    value: {
      invoice: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE/RWhwUfTMpuP2Zfx1~j4nswCANGeJrYOqDcKelaMV4zU/aB/bcrt:utxob:SEsBK9Dl-ID7LnQ6-HDi1AiL-abQAGVi-OxdSBho-fFVgoKG-b4eEK?assignment_name=assetOwner&expiry=1797435713&pk=54c995df12be7e5b944f216da1023bac11fe7b7dc2ff8eb6700dfc9267df787f&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:utxob:SEsBK9Dl-ID7LnQ6-HDi1AiL-abQAGVi-OxdSBho-fFVgoKG-b4eEK",
      expirationTimestamp: 1797435713n,
      batchTransferIdx: 4,
      publicKey: "54c995df12be7e5b944f216da1023bac11fe7b7dc2ff8eb6700dfc9267df787f",
      address: null,
    },
  },
];
