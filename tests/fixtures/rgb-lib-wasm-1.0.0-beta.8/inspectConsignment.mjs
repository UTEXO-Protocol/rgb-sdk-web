// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797349296977,
  "method": "inspectConsignment"
};

export const samples = [
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.version":"number","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.genesis":"object","$.genesis.chainNet":"string","$.genesis.timestamp":"bigint","$.genesis.issuer":"string","$.genesis.name":"string","$.genesis.ticker":"string","$.genesis.details":"null","$.genesis.precision":"number","$.genesis.issuedSupply":"bigint","$.genesis.maxSupply":"null","$.genesis.linkedFromContract":"null","$.genesis.bridgeLocation":"null","$.genesis.rejectList":"null","$.genesis.media":"array","$.genesis.outputs":"array","$.genesis.outputs[0]":"object","$.genesis.outputs[0].txid":"string","$.genesis.outputs[0].vout":"number","$.genesis.outputs[0].blinding":"bigint","$.genesis.outputs[0].assignment":"object","$.genesis.outputs[0].assignment.Fungible":"bigint","$.genesis.outputs[0].isConcealed":"boolean","$.genesis.outputs[0].recipientId":"null","$.genesis.outputs[0].isOurs":"null","$.genesis.outputs[0].isTerminal":"boolean","$.genesis.outputs[1]":"object","$.genesis.outputs[1].txid":"string","$.genesis.outputs[1].vout":"number","$.genesis.outputs[1].blinding":"bigint","$.genesis.outputs[1].assignment":"object","$.genesis.outputs[1].assignment.Fungible":"bigint","$.genesis.outputs[1].isConcealed":"boolean","$.genesis.outputs[1].recipientId":"null","$.genesis.outputs[1].isOurs":"null","$.genesis.outputs[1].isTerminal":"boolean","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].closeMethod":"string","$.witnesses[0].commitmentHex":"string","$.witnesses[0].operations":"array","$.witnesses[0].operations[0]":"object","$.witnesses[0].operations[0].assetId":"string","$.witnesses[0].operations[0].committedTransitionCount":"number","$.witnesses[0].operations[0].committedInputCount":"number","$.witnesses[0].operations[0].transitions":"array","$.witnesses[0].operations[0].transitions[0]":"object","$.witnesses[0].operations[0].transitions[0].type":"string","$.witnesses[0].operations[0].transitions[0].opid":"string","$.witnesses[0].operations[0].transitions[0].inputs":"array","$.witnesses[0].operations[0].transitions[0].inputs[0]":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.opid":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.assignmentType":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.index":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].vin":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs":"array","$.witnesses[0].operations[0].transitions[0].outputs[0]":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].txid":"string","$.witnesses[0].operations[0].transitions[0].outputs[0].vout":"number","$.witnesses[0].operations[0].transitions[0].outputs[0].blinding":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[0].recipientId":"null","$.witnesses[0].operations[0].transitions[0].outputs[0].isOurs":"null","$.witnesses[0].operations[0].transitions[0].outputs[0].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1]":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].txid":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].vout":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].blinding":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[1].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1].recipientId":"string","$.witnesses[0].operations[0].transitions[0].outputs[1].isOurs":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].globals":"array","$.witnesses[0].operations[0].transitions[0].metadata":"array","$.witnesses[0].operations[0].checkedSchema":"null"},
    value: {
      consignmentId: "rgb:csg:pkBbJQ7E-xqGcF7r-L0sRj94-WDyx2vZ-9_r4OpF-gj63mYU#factor-reform-observe",
      version: 1,
      isTransfer: true,
      assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
      assetSchema: "Nia",
      genesis: {
        chainNet: "bcrt",
        timestamp: 1797349304n,
        issuer: "ssi:anonymous",
        name: "Capture NIA",
        ticker: "CAPN",
        details: null,
        precision: 2,
        issuedSupply: 1500n,
        maxSupply: null,
        linkedFromContract: null,
        bridgeLocation: null,
        rejectList: null,
        media: [],
        outputs: [
          {
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 0,
            blinding: 10638592600712042070n,
            assignment: {
              Fungible: 1000n,
            },
            isConcealed: false,
            recipientId: null,
            isOurs: null,
            isTerminal: false,
          },
          {
            txid: "a5b4604cac5f0971dfe0657c24a2489b265a384e540149cc2b8ae98d17f2d769",
            vout: 1,
            blinding: 692617630978334226n,
            assignment: {
              Fungible: 500n,
            },
            isConcealed: false,
            recipientId: null,
            isOurs: null,
            isTerminal: false,
          },
        ],
      },
      witnesses: [
        {
          txid: "cf2ea41c55717412f367a5d9dd4a72c50fde94bc41494b03131ab7a98c23df0b",
          closeMethod: "OpretFirst",
          commitmentHex: "789c6b028ddd2804e608e787b9b5e1a48f040b14c1288aa66e9373fed2e3b748",
          operations: [
            {
              assetId: "rgb:CVvpZ85R-XLlcbbX-kMQ1XF1-jo8k3sS-AZI8MR9-5hQN_EE",
              committedTransitionCount: 1,
              committedInputCount: 1,
              transitions: [
                {
                  type: "Transfer",
                  opid: "3159e90cc15711518d2dbcca35a271aa3c87b62ee24c126f1c644cd066b6a7c8",
                  inputs: [
                    {
                      opout: {
                        opid: "095be967ce515cb95c6db5e4310d571758e8f24dec480648f0c47de6140df841",
                        assignmentType: "Asset",
                        index: 1,
                      },
                      vin: 0,
                      assignment: {
                        Fungible: 500n,
                      },
                    },
                  ],
                  outputs: [
                    {
                      txid: "cf2ea41c55717412f367a5d9dd4a72c50fde94bc41494b03131ab7a98c23df0b",
                      vout: 1,
                      blinding: 16511454591566454708n,
                      assignment: {
                        Fungible: 400n,
                      },
                      isConcealed: false,
                      recipientId: null,
                      isOurs: null,
                      isTerminal: true,
                    },
                    {
                      txid: null,
                      vout: null,
                      blinding: null,
                      assignment: {
                        Fungible: 100n,
                      },
                      isConcealed: true,
                      recipientId: "bcrt:utxob:1LhW4qtL-o9FHLvr-W4rMvah-NAsHksa-3klgG5j-dCUqxho-kBQX0",
                      isOurs: null,
                      isTerminal: true,
                    },
                  ],
                  globals: [],
                  metadata: [],
                },
              ],
              checkedSchema: null,
            },
          ],
        },
      ],
    },
  },
];
