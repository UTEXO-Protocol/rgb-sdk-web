// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "witnessReceive"
};

export const samples = [
  {
    label: "receiver: blank witness invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"string"},
    value: {
      invoice: "rgb:~/~/~/bcrt:wvout:BfFKqxrl-~9CM2V3-4H11mxk-dDVPrpP-u7~yfij-VuSthyr-XsDY2vA?expiry=1797352907&pk=993fd4dfdeb49fd7d2837d3cf659509221b5e4351d99a8a77bfcf92f1308c6d6&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:wvout:BfFKqxrl-~9CM2V3-4H11mxk-dDVPrpP-u7~yfij-VuSthyr-XsDY2vA",
      expirationTimestamp: 1797352907n,
      batchTransferIdx: 2,
      publicKey: "993fd4dfdeb49fd7d2837d3cf659509221b5e4351d99a8a77bfcf92f1308c6d6",
      address: "bcrt1p7992kxh9llggek2alq046ekxgap4f7hf8mh0lj0c5dtwftv89tts85ywpq",
    },
  },
  {
    label: "receiver: named witness invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"string"},
    value: {
      invoice: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE/RWhwUfTMpuP2Zfx1~j4nswCANGeJrYOqDcKelaMV4zU/aW/bcrt:wvout:Be7muGoL-wAPpDhP-Q0eIVgr-Vm6NQiI-h4Pw7Tx-TvjV9V0-wpcjIvA?assignment_name=assetOwner&expiry=1797435713&pk=6caefba8d5da549bb915ce2549d9e2140b517fe51da87338a4474420ba3df816&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:wvout:Be7muGoL-wAPpDhP-Q0eIVgr-Vm6NQiI-h4Pw7Tx-TvjV9V0-wpcjIvA",
      expirationTimestamp: 1797435713n,
      batchTransferIdx: 3,
      publicKey: "6caefba8d5da549bb915ce2549d9e2140b517fe51da87338a4474420ba3df816",
      address: "bcrt1pamnts6stcqp7jrsn6rg7y9vzk4nw34pzyg0qlsa579803404t5cqpeafvn",
    },
  },
];
