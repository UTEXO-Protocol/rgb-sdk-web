// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "witnessReceive"
};

export const samples = [
  {
    label: "receiver: blank witness invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"string"},
    value: {
      invoice: "rgb:~/~/~/bcrt:wvout:BeylGG2f-HGQYW6l-FfAapf8-cNuesKN-s6TDCGP-JRBlBtX-Z9MLCbQ?expiry=1797357998&pk=5e13b7b4c8ad0685d3c73411853d3ab9985b0cc0c697392ae894da74e4a92e7f&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:wvout:BeylGG2f-HGQYW6l-FfAapf8-cNuesKN-s6TDCGP-JRBlBtX-Z9MLCbQ",
      expirationTimestamp: 1797357998n,
      batchTransferIdx: 2,
      publicKey: "5e13b7b4c8ad0685d3c73411853d3ab9985b0cc0c697392ae894da74e4a92e7f",
      address: "bcrt1pajj3smvlr3jpskafg47qd2tlcuxmn6c2xm8fxrpp3uj3qegx6hvsuda3nd",
    },
  },
  {
    label: "receiver: named witness invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"string"},
    value: {
      invoice: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw/RWhwUfTMpuP2Zfx1~j4nswCANGeJrYOqDcKelaMV4zU/aW/bcrt:wvout:Bc2_9~eS-ceAuCE9-mpa2VtX-LihopwI-wa7RdnA-V2G5zKY-JW0VFwQ?assignment_name=assetOwner&expiry=1797440801&pk=74190e0b5391c01aeeee756cd7fd1f22d968a9531fe75800342728482f490fd2&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:wvout:Bc2_9~eS-ceAuCE9-mpa2VtX-LihopwI-wa7RdnA-V2G5zKY-JW0VFwQ",
      expirationTimestamp: 1797440801n,
      batchTransferIdx: 3,
      publicKey: "74190e0b5391c01aeeee756cd7fd1f22d968a9531fe75800342728482f490fd2",
      address: "bcrt1pekl00aujw8szuzz0v6j6m9d4wt3gdznsyvrtk3wecptkrwwv5cys9wuxef",
    },
  },
];
