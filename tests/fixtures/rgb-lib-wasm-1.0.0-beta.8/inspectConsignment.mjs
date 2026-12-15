// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "inspectConsignment"
};

export const samples = [
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.version":"number","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.genesis":"object","$.genesis.chainNet":"string","$.genesis.timestamp":"bigint","$.genesis.issuer":"string","$.genesis.name":"string","$.genesis.ticker":"string","$.genesis.details":"null","$.genesis.precision":"number","$.genesis.issuedSupply":"bigint","$.genesis.maxSupply":"null","$.genesis.linkedFromContract":"null","$.genesis.bridgeLocation":"null","$.genesis.rejectList":"null","$.genesis.media":"array","$.genesis.outputs":"array","$.genesis.outputs[0]":"object","$.genesis.outputs[0].txid":"string","$.genesis.outputs[0].vout":"number","$.genesis.outputs[0].blinding":"bigint","$.genesis.outputs[0].assignment":"object","$.genesis.outputs[0].assignment.Fungible":"bigint","$.genesis.outputs[0].isConcealed":"boolean","$.genesis.outputs[0].recipientId":"null","$.genesis.outputs[0].isOurs":"null","$.genesis.outputs[0].isTerminal":"boolean","$.genesis.outputs[1]":"object","$.genesis.outputs[1].txid":"string","$.genesis.outputs[1].vout":"number","$.genesis.outputs[1].blinding":"bigint","$.genesis.outputs[1].assignment":"object","$.genesis.outputs[1].assignment.Fungible":"bigint","$.genesis.outputs[1].isConcealed":"boolean","$.genesis.outputs[1].recipientId":"null","$.genesis.outputs[1].isOurs":"null","$.genesis.outputs[1].isTerminal":"boolean","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].closeMethod":"string","$.witnesses[0].commitmentHex":"string","$.witnesses[0].operations":"array","$.witnesses[0].operations[0]":"object","$.witnesses[0].operations[0].assetId":"string","$.witnesses[0].operations[0].committedTransitionCount":"number","$.witnesses[0].operations[0].committedInputCount":"number","$.witnesses[0].operations[0].transitions":"array","$.witnesses[0].operations[0].transitions[0]":"object","$.witnesses[0].operations[0].transitions[0].type":"string","$.witnesses[0].operations[0].transitions[0].opid":"string","$.witnesses[0].operations[0].transitions[0].inputs":"array","$.witnesses[0].operations[0].transitions[0].inputs[0]":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.opid":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.assignmentType":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.index":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].vin":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs":"array","$.witnesses[0].operations[0].transitions[0].outputs[0]":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].txid":"string","$.witnesses[0].operations[0].transitions[0].outputs[0].vout":"number","$.witnesses[0].operations[0].transitions[0].outputs[0].blinding":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[0].recipientId":"null","$.witnesses[0].operations[0].transitions[0].outputs[0].isOurs":"null","$.witnesses[0].operations[0].transitions[0].outputs[0].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1]":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].txid":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].vout":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].blinding":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[1].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1].recipientId":"string","$.witnesses[0].operations[0].transitions[0].outputs[1].isOurs":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].globals":"array","$.witnesses[0].operations[0].transitions[0].metadata":"array","$.witnesses[0].operations[0].checkedSchema":"null"},
    value: {
      consignmentId: "rgb:csg:oNE12Vxq-4Kxuzho-9Lr94JO-1uLwn~0-M95iV1r-~YSf9tY#volcano-mustang-stereo",
      version: 1,
      isTransfer: true,
      assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
      assetSchema: "Nia",
      genesis: {
        chainNet: "bcrt",
        timestamp: 1797354395n,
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
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 0,
            blinding: 14441316666034088964n,
            assignment: {
              Fungible: 1000n,
            },
            isConcealed: false,
            recipientId: null,
            isOurs: null,
            isTerminal: false,
          },
          {
            txid: "6cfb2bd3cdeb68134db8d68453950a02e7e1587165bfa86b72a2e0238f50ef41",
            vout: 1,
            blinding: 13024363781007515093n,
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
          txid: "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
          closeMethod: "OpretFirst",
          commitmentHex: "355f300f01136a9f7424a70b2aaf9c31eb3b5859990d01fb9edc7dba0d7e6e98",
          operations: [
            {
              assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
              committedTransitionCount: 1,
              committedInputCount: 1,
              transitions: [
                {
                  type: "Transfer",
                  opid: "440f41e342cda7fd8be617bc3727de2b27ddbd6459103b2e35fb67e2a0ca518b",
                  inputs: [
                    {
                      opout: {
                        opid: "60ccdc16d1cd36df9fd4500286b33e2ded97292a23d6c67a41d964b37ca62c0c",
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
                      txid: "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
                      vout: 1,
                      blinding: 16557571459574476821n,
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
                      recipientId: "bcrt:utxob:EmHTtCGK-wzrSt1d-4Ckp3uv-qrDsHlk-o8uQ4m6-9jrrQ5R-RnZ2p",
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
