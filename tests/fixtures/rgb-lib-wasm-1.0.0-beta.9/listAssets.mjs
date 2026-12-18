// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "listAssets"
};

export const samples = [
  {
    label: "sender: empty wallet",
    types: {"$":"object","$.nia":"array","$.uda":"array","$.cfa":"array","$.ifa":"array","$.bfa":"array"},
    value: {
      nia: [],
      uda: [],
      cfa: [],
      ifa: [],
      bfa: [],
    },
  },
  {
    label: "sender: with NIA and IFA",
    types: {"$":"object","$.nia":"array","$.nia[0]":"object","$.nia[0].assetId":"string","$.nia[0].ticker":"string","$.nia[0].name":"string","$.nia[0].details":"null","$.nia[0].precision":"number","$.nia[0].issuedSupply":"bigint","$.nia[0].timestamp":"bigint","$.nia[0].addedAt":"bigint","$.nia[0].balance":"object","$.nia[0].balance.settled":"bigint","$.nia[0].balance.future":"bigint","$.nia[0].balance.spendable":"bigint","$.nia[0].media":"null","$.uda":"array","$.cfa":"array","$.ifa":"array","$.ifa[0]":"object","$.ifa[0].assetId":"string","$.ifa[0].ticker":"string","$.ifa[0].name":"string","$.ifa[0].details":"null","$.ifa[0].precision":"number","$.ifa[0].initialSupply":"bigint","$.ifa[0].maxSupply":"bigint","$.ifa[0].knownCirculatingSupply":"bigint","$.ifa[0].timestamp":"bigint","$.ifa[0].addedAt":"bigint","$.ifa[0].balance":"object","$.ifa[0].balance.settled":"bigint","$.ifa[0].balance.future":"bigint","$.ifa[0].balance.spendable":"bigint","$.ifa[0].media":"null","$.ifa[0].rejectList":"null","$.bfa":"array"},
    value: {
      nia: [
        {
          assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
          ticker: "CAPN",
          name: "Capture NIA",
          details: null,
          precision: 2,
          issuedSupply: 1500n,
          timestamp: 1797601186n,
          addedAt: 1797601186n,
          balance: {
            settled: 1500n,
            future: 1500n,
            spendable: 1500n,
          },
          media: null,
        },
      ],
      uda: [],
      cfa: [],
      ifa: [
        {
          assetId: "rgb:bLpAoePH-2ZJ8SNS-rcYO3tl-6TGh6BJ-a68Mhm0-b1tQFHE",
          ticker: "CAPI",
          name: "Capture IFA",
          details: null,
          precision: 0,
          initialSupply: 500n,
          maxSupply: 1000n,
          knownCirculatingSupply: 700n,
          timestamp: 1797601186n,
          addedAt: 1797601186n,
          balance: {
            settled: 500n,
            future: 700n,
            spendable: 500n,
          },
          media: null,
          rejectList: null,
        },
      ],
      bfa: [],
    },
  },
  {
    label: "receiver: settled receives",
    types: {"$":"object","$.nia":"array","$.nia[0]":"object","$.nia[0].assetId":"string","$.nia[0].ticker":"string","$.nia[0].name":"string","$.nia[0].details":"null","$.nia[0].precision":"number","$.nia[0].issuedSupply":"bigint","$.nia[0].timestamp":"bigint","$.nia[0].addedAt":"bigint","$.nia[0].balance":"object","$.nia[0].balance.settled":"bigint","$.nia[0].balance.future":"bigint","$.nia[0].balance.spendable":"bigint","$.nia[0].media":"null","$.uda":"array","$.cfa":"array","$.ifa":"array","$.bfa":"array"},
    value: {
      nia: [
        {
          assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
          ticker: "CAPN",
          name: "Capture NIA",
          details: null,
          precision: 2,
          issuedSupply: 1500n,
          timestamp: 1797601186n,
          addedAt: 1797601188n,
          balance: {
            settled: 150n,
            future: 150n,
            spendable: 150n,
          },
          media: null,
        },
      ],
      uda: [],
      cfa: [],
      ifa: [],
      bfa: [],
    },
  },
];
