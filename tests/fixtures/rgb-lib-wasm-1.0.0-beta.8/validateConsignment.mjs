// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "validateConsignment"
};

export const samples = [
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.safeHeight":"null","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].status":"object","$.witnesses[0].status.mined":"object","$.witnesses[0].status.mined.height":"number","$.witnesses[0].status.mined.timestamp":"bigint","$.witnesses[0].status.mined.blockHash":"null","$.witnesses[0].fromConsignment":"boolean","$.warnings":"array","$.inspection":"null"},
    value: {
      consignmentId: "rgb:csg:oNE12Vxq-4Kxuzho-9Lr94JO-1uLwn~0-M95iV1r-~YSf9tY#volcano-mustang-stereo",
      isTransfer: true,
      assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
      assetSchema: "Nia",
      safeHeight: null,
      witnesses: [
        {
          txid: "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
          status: {
            mined: {
              height: 277,
              timestamp: 1797354399n,
              blockHash: null,
            },
          },
          fromConsignment: false,
        },
      ],
      warnings: [],
      inspection: null,
    },
  },
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.safeHeight":"number","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].status":"string","$.witnesses[0].fromConsignment":"boolean","$.warnings":"array","$.warnings[0]":"object","$.warnings[0].unsafeHistory":"object","$.warnings[0].unsafeHistory.txids":"array","$.warnings[0].unsafeHistory.txids[0]":"string","$.inspection":"object","$.inspection.consignmentId":"string","$.inspection.version":"number","$.inspection.isTransfer":"boolean","$.inspection.assetId":"string","$.inspection.assetSchema":"string","$.inspection.genesis":"object","$.inspection.genesis.chainNet":"string","$.inspection.genesis.timestamp":"bigint","$.inspection.genesis.issuer":"string","$.inspection.genesis.name":"string","$.inspection.genesis.ticker":"string","$.inspection.genesis.details":"null","$.inspection.genesis.precision":"number","$.inspection.genesis.issuedSupply":"bigint","$.inspection.genesis.maxSupply":"null","$.inspection.genesis.linkedFromContract":"null","$.inspection.genesis.bridgeLocation":"null","$.inspection.genesis.rejectList":"null","$.inspection.genesis.media":"array","$.inspection.genesis.outputs":"array","$.inspection.genesis.outputs[0]":"object","$.inspection.genesis.outputs[0].txid":"string","$.inspection.genesis.outputs[0].vout":"number","$.inspection.genesis.outputs[0].blinding":"bigint","$.inspection.genesis.outputs[0].assignment":"object","$.inspection.genesis.outputs[0].assignment.Fungible":"bigint","$.inspection.genesis.outputs[0].isConcealed":"boolean","$.inspection.genesis.outputs[0].recipientId":"null","$.inspection.genesis.outputs[0].isOurs":"null","$.inspection.genesis.outputs[0].isTerminal":"boolean","$.inspection.genesis.outputs[1]":"object","$.inspection.genesis.outputs[1].txid":"string","$.inspection.genesis.outputs[1].vout":"number","$.inspection.genesis.outputs[1].blinding":"bigint","$.inspection.genesis.outputs[1].assignment":"object","$.inspection.genesis.outputs[1].assignment.Fungible":"bigint","$.inspection.genesis.outputs[1].isConcealed":"boolean","$.inspection.genesis.outputs[1].recipientId":"null","$.inspection.genesis.outputs[1].isOurs":"null","$.inspection.genesis.outputs[1].isTerminal":"boolean","$.inspection.witnesses":"array","$.inspection.witnesses[0]":"object","$.inspection.witnesses[0].txid":"string","$.inspection.witnesses[0].closeMethod":"string","$.inspection.witnesses[0].commitmentHex":"string","$.inspection.witnesses[0].operations":"array","$.inspection.witnesses[0].operations[0]":"object","$.inspection.witnesses[0].operations[0].assetId":"string","$.inspection.witnesses[0].operations[0].committedTransitionCount":"number","$.inspection.witnesses[0].operations[0].committedInputCount":"number","$.inspection.witnesses[0].operations[0].transitions":"array","$.inspection.witnesses[0].operations[0].transitions[0]":"object","$.inspection.witnesses[0].operations[0].transitions[0].type":"string","$.inspection.witnesses[0].operations[0].transitions[0].opid":"string","$.inspection.witnesses[0].operations[0].transitions[0].inputs":"array","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0]":"object","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].opout":"object","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].opout.opid":"string","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].opout.assignmentType":"string","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].opout.index":"number","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].vin":"number","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].assignment":"object","$.inspection.witnesses[0].operations[0].transitions[0].inputs[0].assignment.Fungible":"bigint","$.inspection.witnesses[0].operations[0].transitions[0].outputs":"array","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0]":"object","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].txid":"string","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].vout":"number","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].blinding":"bigint","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].assignment":"object","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].assignment.Fungible":"bigint","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].isConcealed":"boolean","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].recipientId":"null","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].isOurs":"null","$.inspection.witnesses[0].operations[0].transitions[0].outputs[0].isTerminal":"boolean","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1]":"object","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].txid":"null","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].vout":"null","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].blinding":"null","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].assignment":"object","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].assignment.Fungible":"bigint","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].isConcealed":"boolean","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].recipientId":"string","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].isOurs":"null","$.inspection.witnesses[0].operations[0].transitions[0].outputs[1].isTerminal":"boolean","$.inspection.witnesses[0].operations[0].transitions[0].globals":"array","$.inspection.witnesses[0].operations[0].transitions[0].metadata":"array","$.inspection.witnesses[0].operations[0].checkedSchema":"null"},
    value: {
      consignmentId: "rgb:csg:oNE12Vxq-4Kxuzho-9Lr94JO-1uLwn~0-M95iV1r-~YSf9tY#volcano-mustang-stereo",
      isTransfer: true,
      assetId: "rgb:YMzcFtHN-Nt_f1FA-ChrM_Le-2XKSoj1-sZ6Qdlk-s3ymLAw",
      assetSchema: "Nia",
      safeHeight: 278,
      witnesses: [
        {
          txid: "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
          status: "tentative",
          fromConsignment: true,
        },
      ],
      warnings: [
        {
          unsafeHistory: {
            txids: [
              "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
            ],
          },
        },
      ],
      inspection: {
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
  },
];
