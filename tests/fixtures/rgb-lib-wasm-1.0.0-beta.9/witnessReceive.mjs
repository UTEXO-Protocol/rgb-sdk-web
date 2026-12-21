// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "witnessReceive"
};

export const samples = [
  {
    label: "receiver: blank witness invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"string"},
    value: {
      invoice: "rgb:~/~/~/bcrt:wvout:BbR8w1EN-cilFo1M-vNCQskJ-VUDGI73-p_n2ZH_-mtJRL7C-IwKOjfA?expiry=1797604788&pk=bbb188db47851d374f60dbb6c0e1ba9f94516d32c5aaaa41b42354f847bdf180&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:wvout:BbR8w1EN-cilFo1M-vNCQskJ-VUDGI73-p_n2ZH_-mtJRL7C-IwKOjfA",
      expirationTimestamp: 1797604788n,
      batchTransferIdx: 2,
      publicKey: "bbb188db47851d374f60dbb6c0e1ba9f94516d32c5aaaa41b42354f847bdf180",
      address: "bcrt1pk37vx5gdwg55tg6n9u6zgtysj42qcc3mm6060kv3l6ddy5f0kzyq79yx2t",
    },
  },
  {
    label: "receiver: named witness invoice",
    types: {"$":"object","$.invoice":"string","$.recipientId":"string","$.expirationTimestamp":"bigint","$.batchTransferIdx":"number","$.publicKey":"string","$.address":"string"},
    value: {
      invoice: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A/RWhwUfTMpuP2Zfx1~j4nswCANGeJrYOqDcKelaMV4zU/aW/bcrt:wvout:BYqUC7WT-LglLG0m-3zaHTVh-2f0srPX-KAVWhae-17zGZvC-~1wQEPw?assignment_name=assetOwner&expiry=1797687592&pk=0e8505d16e8dfacac2205621a67c3b9bfe05541c1595838fade6dfaedae1892a&endpoints=rpc://127.0.0.1:3002/json-rpc",
      recipientId: "bcrt:wvout:BYqUC7WT-LglLG0m-3zaHTVh-2f0srPX-KAVWhae-17zGZvC-~1wQEPw",
      expirationTimestamp: 1797687592n,
      batchTransferIdx: 3,
      publicKey: "0e8505d16e8dfacac2205621a67c3b9bfe05541c1595838fade6dfaedae1892a",
      address: "bcrt1p322qhdvn9cy5kx6fklx6r56krk0a9jk0tjsp2ksknmtme3nx7zlswx8u3h",
    },
  },
];
