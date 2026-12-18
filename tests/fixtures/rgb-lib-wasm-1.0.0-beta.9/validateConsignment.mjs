// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "validateConsignment"
};

export const samples = [
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.safeHeight":"null","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].status":"object","$.witnesses[0].status.mined":"object","$.witnesses[0].status.mined.height":"number","$.witnesses[0].status.mined.timestamp":"bigint","$.witnesses[0].status.mined.blockHash":"null","$.witnesses[0].fromConsignment":"boolean","$.warnings":"array","$.inspection":"null"},
    value: {
      consignmentId: "rgb:csg:qpVLgt_Y-Pa46l06-Xy4arP2-E1~ZQjC-_QrMKW1-L8gOrzU#visa-fabric-fiber",
      isTransfer: true,
      assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
      assetSchema: "Nia",
      safeHeight: null,
      witnesses: [
        {
          txid: "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
          status: {
            mined: {
              height: 1610,
              timestamp: 1797601191n,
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
      consignmentId: "rgb:csg:qpVLgt_Y-Pa46l06-Xy4arP2-E1~ZQjC-_QrMKW1-L8gOrzU#visa-fabric-fiber",
      isTransfer: true,
      assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
      assetSchema: "Nia",
      safeHeight: 1610,
      witnesses: [
        {
          txid: "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
          status: "tentative",
          fromConsignment: true,
        },
      ],
      warnings: [
        {
          unsafeHistory: {
            txids: [
              "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
            ],
          },
        },
      ],
      inspection: {
        consignmentId: "rgb:csg:qpVLgt_Y-Pa46l06-Xy4arP2-E1~ZQjC-_QrMKW1-L8gOrzU#visa-fabric-fiber",
        version: 1,
        isTransfer: true,
        assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
        assetSchema: "Nia",
        genesis: {
          chainNet: "bcrt",
          timestamp: 1797601186n,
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
              txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
              vout: 0,
              blinding: 12736191470569300159n,
              assignment: {
                Fungible: 1000n,
              },
              isConcealed: false,
              recipientId: null,
              isOurs: null,
              isTerminal: false,
            },
            {
              txid: "f516d2f776625305d6731ce0df80e46417327a36b23282fdc5ab5dbd653dcd89",
              vout: 1,
              blinding: 11887236572132321605n,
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
            txid: "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
            closeMethod: "OpretFirst",
            commitmentHex: "9f5b278e6c052942a18a95e0af5fcc485dc08334f13e44b94800cf27187653a4",
            operations: [
              {
                assetId: "rgb:lq5oBFYe-u9nz2XT-9Oj480V-_xETE~1-AJIxu5x-vJwnT8A",
                committedTransitionCount: 1,
                committedInputCount: 1,
                transitions: [
                  {
                    type: "Transfer",
                    opid: "ca4ce009241a47b0de08f26faef7b54c450fb2d94a02bfdd69e9708b7bc1b83c",
                    inputs: [
                      {
                        opout: {
                          opid: "96ae6804561ebbd9f3d974fd3a3e3cd15fb111313fd40248c6ee71bc9c274fc0",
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
                        txid: "d897dd207cc49bec3aaa5337b01ea7c37b11c0ea29ade216bd792e263d83ce59",
                        vout: 1,
                        blinding: 14419272290520234899n,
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
                        recipientId: "bcrt:utxob:DhPMi2_q-oPWEGap-4Sk9Ort-wWaj9YF-iPX9x2Y-hdfWmEV-4enp6",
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
