// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.7 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.7",
  "wasmSha256": "fe77124e9dde84f16e6db7432dc562257ed47a02ec674c1d894fe0343c463f19",
  "source": "captured",
  "capturedAt": 1796204835952,
  "method": "inspectConsignment"
};

export const samples = [
  {
    label: "receiver: received NIA consignment",
    types: {"$":"object","$.consignmentId":"string","$.version":"number","$.isTransfer":"boolean","$.assetId":"string","$.assetSchema":"string","$.genesis":"object","$.genesis.chainNet":"string","$.genesis.timestamp":"bigint","$.genesis.issuer":"string","$.genesis.name":"string","$.genesis.ticker":"string","$.genesis.details":"undefined","$.genesis.precision":"number","$.genesis.issuedSupply":"bigint","$.genesis.maxSupply":"undefined","$.genesis.linkedFromContract":"undefined","$.genesis.bridgeLocation":"undefined","$.genesis.rejectList":"undefined","$.genesis.media":"array","$.genesis.outputs":"array","$.genesis.outputs[0]":"object","$.genesis.outputs[0].txid":"string","$.genesis.outputs[0].vout":"number","$.genesis.outputs[0].blinding":"bigint","$.genesis.outputs[0].assignment":"object","$.genesis.outputs[0].assignment.Fungible":"bigint","$.genesis.outputs[0].isConcealed":"boolean","$.genesis.outputs[0].recipientId":"undefined","$.genesis.outputs[0].isOurs":"undefined","$.genesis.outputs[0].isTerminal":"boolean","$.genesis.outputs[1]":"object","$.genesis.outputs[1].txid":"string","$.genesis.outputs[1].vout":"number","$.genesis.outputs[1].blinding":"bigint","$.genesis.outputs[1].assignment":"object","$.genesis.outputs[1].assignment.Fungible":"bigint","$.genesis.outputs[1].isConcealed":"boolean","$.genesis.outputs[1].recipientId":"undefined","$.genesis.outputs[1].isOurs":"undefined","$.genesis.outputs[1].isTerminal":"boolean","$.witnesses":"array","$.witnesses[0]":"object","$.witnesses[0].txid":"string","$.witnesses[0].closeMethod":"string","$.witnesses[0].commitmentHex":"string","$.witnesses[0].operations":"array","$.witnesses[0].operations[0]":"object","$.witnesses[0].operations[0].assetId":"string","$.witnesses[0].operations[0].committedTransitionCount":"number","$.witnesses[0].operations[0].committedInputCount":"number","$.witnesses[0].operations[0].transitions":"array","$.witnesses[0].operations[0].transitions[0]":"object","$.witnesses[0].operations[0].transitions[0].type":"string","$.witnesses[0].operations[0].transitions[0].opid":"string","$.witnesses[0].operations[0].transitions[0].inputs":"array","$.witnesses[0].operations[0].transitions[0].inputs[0]":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.opid":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.assignmentType":"string","$.witnesses[0].operations[0].transitions[0].inputs[0].opout.index":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].vin":"number","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].inputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs":"array","$.witnesses[0].operations[0].transitions[0].outputs[0]":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].txid":"string","$.witnesses[0].operations[0].transitions[0].outputs[0].vout":"number","$.witnesses[0].operations[0].transitions[0].outputs[0].blinding":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[0].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[0].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[0].recipientId":"undefined","$.witnesses[0].operations[0].transitions[0].outputs[0].isOurs":"undefined","$.witnesses[0].operations[0].transitions[0].outputs[0].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1]":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].txid":"undefined","$.witnesses[0].operations[0].transitions[0].outputs[1].vout":"undefined","$.witnesses[0].operations[0].transitions[0].outputs[1].blinding":"undefined","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment":"object","$.witnesses[0].operations[0].transitions[0].outputs[1].assignment.Fungible":"bigint","$.witnesses[0].operations[0].transitions[0].outputs[1].isConcealed":"boolean","$.witnesses[0].operations[0].transitions[0].outputs[1].recipientId":"string","$.witnesses[0].operations[0].transitions[0].outputs[1].isOurs":"undefined","$.witnesses[0].operations[0].transitions[0].outputs[1].isTerminal":"boolean","$.witnesses[0].operations[0].transitions[0].globals":"array","$.witnesses[0].operations[0].transitions[0].metadata":"array"},
    value: {
      consignmentId: "rgb:csg:b5yqcD0b-d0gVpv1-1D8k7zY-L5u45pJ-tzLLp74-1UFVE58#karate-level-monarch",
      version: 1,
      isTransfer: true,
      assetId: "rgb:~e~BpBMU-3cYigKd-cq2kYbl-E2gFSPQ-Jp33TA1-TLX~mDM",
      assetSchema: "Nia",
      genesis: {
        chainNet: "bcrt",
        timestamp: 1796204849n,
        issuer: "ssi:anonymous",
        name: "Capture NIA",
        ticker: "CAPN",
        details: undefined,
        precision: 2,
        issuedSupply: 1500n,
        maxSupply: undefined,
        linkedFromContract: undefined,
        bridgeLocation: undefined,
        rejectList: undefined,
        media: [],
        outputs: [
          {
            txid: "b258b447cd4f63ecc1c69b450dc36990a965454a93029ebd0ca5bebccbf6044c",
            vout: 6,
            blinding: 11647964415408723102n,
            assignment: {
              Fungible: 1000n,
            },
            isConcealed: false,
            recipientId: undefined,
            isOurs: undefined,
            isTerminal: false,
          },
          {
            txid: "b258b447cd4f63ecc1c69b450dc36990a965454a93029ebd0ca5bebccbf6044c",
            vout: 8,
            blinding: 18107162205328433126n,
            assignment: {
              Fungible: 500n,
            },
            isConcealed: false,
            recipientId: undefined,
            isOurs: undefined,
            isTerminal: false,
          },
        ],
      },
      witnesses: [
        {
          txid: "ac8e6201ec214ddaac27dfe79b91f72e041e58bc151c8482103ad6237a65acf6",
          closeMethod: "opretFirst",
          commitmentHex: "012cd0bb3efa81ec3c324eb6a2f72cd38438e53b63fef45dfe1b1ee1c0f28c92",
          operations: [
            {
              assetId: "rgb:~e~BpBMU-3cYigKd-cq2kYbl-E2gFSPQ-Jp33TA1-TLX~mDM",
              committedTransitionCount: 1,
              committedInputCount: 1,
              transitions: [
                {
                  type: "Transfer",
                  opid: "1d27c9d53f7c842c71d3fbaff3b0211d95a3c9634ab5cb8e5b3445a12e5160ac",
                  inputs: [
                    {
                      opout: {
                        opid: "fdefc1a41314ddc62280a75cab69186e513680548f409a77dd30354cb5ff9833",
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
                      txid: "ac8e6201ec214ddaac27dfe79b91f72e041e58bc151c8482103ad6237a65acf6",
                      vout: 1,
                      blinding: 12601753065975988816n,
                      assignment: {
                        Fungible: 400n,
                      },
                      isConcealed: false,
                      recipientId: undefined,
                      isOurs: undefined,
                      isTerminal: true,
                    },
                    {
                      txid: undefined,
                      vout: undefined,
                      blinding: undefined,
                      assignment: {
                        Fungible: 100n,
                      },
                      isConcealed: true,
                      recipientId: "bcrt:utxob:hyduqN3i-8SWmkkU-huNkqWa-t_K2L8g-6ebxSBC-uhYTEew-ZoKDw",
                      isOurs: undefined,
                      isTerminal: true,
                    },
                  ],
                  globals: [],
                  metadata: [],
                },
              ],
            },
          ],
        },
      ],
    },
  },
];
