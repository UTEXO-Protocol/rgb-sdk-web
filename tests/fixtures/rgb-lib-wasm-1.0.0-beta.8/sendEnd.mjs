// Captured from @utexo/rgb-lib-wasm 1.0.0-beta.8 by `npm run capture:fixtures`.
// Do not edit by hand: rerun the capture. Values are kept as the runtime built
// them (BigInt, Map, undefined); `types` lists the kind at every path.
export const meta = {
  "runtime": "@utexo/rgb-lib-wasm",
  "version": "1.0.0-beta.8",
  "wasmSha256": "f3feb90574884cf9a87a2aeed931e8a205dc1893bee18ee3d8cbb69e66f97cf7",
  "source": "captured",
  "capturedAt": 1797354389335,
  "method": "sendEnd"
};

export const samples = [
  {
    label: "sender: send to blinded",
    types: {"$":"object","$.txid":"string","$.batchTransferIdx":"number","$.entropy":"bigint"},
    value: {
      txid: "7d422d35549464cefe6b7426988f441defba3220c5a72009d2e740245d0ad128",
      batchTransferIdx: 4,
      entropy: 3855887647341071145n,
    },
  },
  {
    label: "sender: send to witness",
    types: {"$":"object","$.txid":"string","$.batchTransferIdx":"number","$.entropy":"bigint"},
    value: {
      txid: "366a75b6a0cb00b64c1d61bbdb096d5018ae0139c751941639c387b08c5e039f",
      batchTransferIdx: 5,
      entropy: 14137078351648979673n,
    },
  },
];
