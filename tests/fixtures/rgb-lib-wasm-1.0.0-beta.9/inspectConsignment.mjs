// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.9 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.9",
  "wasmSha256": "41046bdaef34d4f487c76ca61be43bf53de88b8627e13045adb7becd777df39d",
  "source": "captured",
  "capturedAt": 1797601183190,
  "method": "inspectConsignment"
};

export const samples = [
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.version":"number","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.genesis":"object","$.genesis.chainNet":"string","$.genesis.timestamp":"bigint","$.genesis.issuer":"string","$.genesis.name":"string","$.genesis.ticker":"string","$.genesis.details":"null","$.genesis.precision":"number","$.genesis.issuedSupply":"bigint","$.genesis.maxSupply":"null","$.genesis.linkedFromContract":"null","$.genesis.bridgeLocation":"null","$.genesis.rejectList":"null","$.genesis.media":"array","$.genesis.outputs":"array","$.genesis.outputs[0]":"object","$.genesis.outputs[0].txid":"string","$.genesis.outputs[0].vout":"number","$.genesis.outputs[0].blinding":"bigint","$.genesis.outputs[0].assignment":"object","$.genesis.outputs[0].assignment.Fungible":"bigint","$.genesis.outputs[0].isConcealed":"boolean","$.genesis.outputs[0].recipientId":"null","$.genesis.outputs[0].isOurs":"null","$.genesis.outputs[0].isTerminal":"boolean","$.genesis.outputs[1]":"object","$.genesis.outputs[1].txid":"string","$.genesis.outputs[1].vout":"number","$.genesis.outputs[1].blinding":"bigint","$.genesis.outputs[1].assignment":"object","$.genesis.outputs[1].assignment.Fungible":"bigint","$.genesis.outputs[1].isConcealed":"boolean","$.genesis.outputs[1].recipientId":"null","$.genesis.outputs[1].isOurs":"null","$.genesis.outputs[1].isTerminal":"boolean","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].closeMethod":"string","$.witnesses[0].commitmentHex":"string","$.witnesses[0].operations":"array","$.witnesses[0].operations[0]":"object","$.witnesses[0].operations[0].assetId":"string","$.witnesses[0].operations[0].committedTransitionCount":"number","$.witnesses[0].operations[0].committedInputCount":"number","$.witnesses[0].operations[0].transitions":"array","$.witnesses[0].operations[0].transitions[0]":"object","$.witnesses[0].operations[0].transitions[0].type":"string","$.witnesses[0].operations[0].transitions[0].opid":"string","$.witnesses[0].operations[0].transitions[0].inputs":"array","$.witnesses[0].operations[0].transitions[0].inputs[0]":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.opid":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.assignmentType":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.index":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].vin":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs":"array","$.witnesses[0].operations[0].transitions[0].outputs[0]":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].txid":"string","$.witnesses[0].operations[0].transitions[0].outputs[0].vout":"number","$.witnesses[0].operations[0].transitions[0].outputs[0].blinding":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[0].recipientId":"null","$.witnesses[0].operations[0].transitions[0].outputs[0].isOurs":"null","$.witnesses[0].operations[0].transitions[0].outputs[0].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1]":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].txid":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].vout":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].blinding":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[1].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1].recipientId":"string","$.witnesses[0].operations[0].transitions[0].outputs[1].isOurs":"null","$.witnesses[0].operations[0].transitions[0].outputs[1].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].globals":"array","$.witnesses[0].operations[0].transitions[0].metadata":"array","$.witnesses[0].operations[0].checkedSchema":"null"},
    value: {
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
];
