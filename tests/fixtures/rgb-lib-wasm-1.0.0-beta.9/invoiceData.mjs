// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "invoiceData"
};

export const samples = [
  {
    label: "sender: send to blinded",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:utxob:DhPMi2_q-oPWEGap-4Sk9Ort-wWaj9YF-iPX9x2Y-hdfWmEV-4enp6",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797604788n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "3f45b6d973ed3152548982f66c2a0c7b2f2ff80fe7d14f974c72cef339ca6a1d",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: decode named invoice",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"string","$.assetId":"string","$.assignment":"object","$.assignment.Fungible":"bigint","$.assignmentName":"string","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:wvout:BYqUC7WT-LglLG0m-3zaHTVh-2f0srPX-KAVWhae-17zGZvC-~1wQEPw",
      assetSchema: "Nia",
      assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
      assignment: {
        Fungible: 7n,
      },
      assignmentName: "assetOwner",
      network: "Regtest",
      expirationTimestamp: 1797687592n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "0e8505d16e8dfacac2205621a67c3b9bfe05541c1595838fade6dfaedae1892a",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: send to witness",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:wvout:BbR8w1EN-cilFo1M-vNCQskJ-VUDGI73-p_n2ZH_-mtJRL7C-IwKOjfA",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797604788n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "bbb188db47851d374f60dbb6c0e1ba9f94516d32c5aaaa41b42354f847bdf180",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
  {
    label: "sender: send begin",
    types: {"$":"object","$.recipientId":"string","$.assetSchema":"null","$.assetId":"null","$.assignment":"string","$.assignmentName":"null","$.network":"string","$.expirationTimestamp":"bigint","$.transportEndpoints":"array","$.transportEndpoints[0]":"string","$.publicKey":"string","$.encryption":"string","$.unknownQueryParams":"object"},
    value: {
      recipientId: "bcrt:utxob:EXoI9tcT-1hneiFz-_4R5UB2-n3xmhlS-r4RUECz-e34okMZ-SVlY_",
      assetSchema: null,
      assetId: null,
      assignment: "Any",
      assignmentName: null,
      network: "Regtest",
      expirationTimestamp: 1797604792n,
      transportEndpoints: [
        "rpc://127.0.0.1:3002/json-rpc",
      ],
      publicKey: "946a78fe77498429ea376decbe7fbc8064113a7c4f0d7c4a04323ad95d3bf411",
      encryption: "Required",
      unknownQueryParams: {},
    },
  },
];
