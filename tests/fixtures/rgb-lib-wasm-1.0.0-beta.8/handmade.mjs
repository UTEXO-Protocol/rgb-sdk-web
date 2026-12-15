// Handmade positive samples: shapes the stand could not produce, built from
// captured samples and the beta.8 types at `meta.rustCommit`
// (rgb_lib_wasm_bindings.d.ts: `Media`, `AssetBFA`, `PendingVanillaTx`,
// `RefreshedTransfer`, `ReceivedMint`, `RgbLibError`). Since beta.8 an rgb-lib
// error is a JS `Error`: `code` and `name` hold the variant, its fields are own
// properties in camelCase, `AssignmentsCollection` included. An absent Option
// is `null`. The inspection enums (`TransitionGlobal`, `TransitionMetadata`,
// `RgbBridgeLocationInfo`, `RgbRejectListInfo`) are `{ Variant: value }`.
// `getFeeEstimation` is here because the stand's esplora had no fee data at
// the beta.8 capture (see README.md); its value is the beta.7 capture.
import { rgbLibError } from '../../fake-rgb-lib-wasm.mjs';
import * as inspectConsignment from './inspectConsignment.mjs';
import * as listAssets from './listAssets.mjs';
import * as validateConsignment from './validateConsignment.mjs';
import { sample, U64_MAX, variant } from '../lib.mjs';

export const meta = {
  runtime: '@utexo/rgb-lib-wasm',
  version: '1.0.0-beta.8',
  source: 'handmade',
  rustCommit: 'b99ebfb30af9ed5e2ee1e2cf5907b278ca0f8693', // tag v1.0.0-beta.8
};

const assets = sample(listAssets, 'sender: with NIA and IFA');
const inspection = sample(
  inspectConsignment,
  'receiver: received NIA consignment'
);
const validation = sample(
  validateConsignment,
  'receiver: received NIA consignment'
);
const evm = { chainId: 42161n, address: `0x${'c'.repeat(40)}` };
const output = (assignment, extra = {}) => ({
  txid: null,
  vout: null,
  blinding: null,
  assignment,
  isConcealed: true,
  recipientId: null,
  isOurs: null,
  isTerminal: true,
  ...extra,
});

export const cases = [
  {
    method: 'getFeeEstimation',
    label: 'fee rate (beta.7 capture)',
    basedOn:
      'getFeeEstimation: sender: empty wallet, rgb-lib-wasm 1.0.0-beta.7',
    value: 4,
  },
  {
    method: 'listPendingVanillaTxs',
    label: 'every type',
    basedOn: 'src/wallet/offline.rs PendingVanillaTx',
    value: ['CreateUtxos', 'Drain', 'SendBtc'].map((type, i) => ({
      txid: `0${i}`.repeat(32),
      type,
    })),
  },
  {
    method: 'listAssets',
    label: 'NIA with media',
    basedOn: 'listAssets: sender: with NIA and IFA',
    value: variant(assets, (v) => {
      v.nia[0].media = {
        filePath: '/media/0a1b',
        digest: 'ab'.repeat(32),
        mime: 'image/png',
      };
    }),
  },
  {
    method: 'listAssets',
    label: 'BFA asset',
    basedOn: 'src/wallet/offline.rs AssetBFA, from the captured IFA',
    value: variant(assets, (v) => {
      const { maxSupply, initialSupply, rejectList, ...bfa } = v.ifa[0];
      void maxSupply;
      void initialSupply;
      void rejectList;
      v.bfa = [
        {
          ...bfa,
          assetId: 'rgb:handmade-bfa',
          ticker: 'BFA',
          name: 'Bridged',
          details: 'bridged from EVM',
          precision: 6,
          knownCirculatingSupply: 21_000_000_000_000n,
          media: {
            filePath: '/media/bfa',
            digest: 'cd'.repeat(32),
            mime: 'image/svg+xml',
          },
          bridgeLocation: {
            Evm: {
              chainId: 42161n,
              address: `0x${'e'.repeat(40)}`,
            },
          },
          rejectList: { Url: 'https://reject.example/list' },
        },
      ];
    }),
  },
  {
    method: 'listAssets',
    label: 'IFA with an EVM reject list',
    basedOn: 'src/no_wallet/inspection.rs RgbRejectListInfo::Evm',
    value: variant(assets, (v) => {
      v.ifa[0].rejectList = {
        Evm: { chainId: 1n, address: `0x${'f'.repeat(40)}` },
      };
    }),
  },
  {
    method: 'listAssets',
    label: 'absent buckets (Option<Vec> = None)',
    basedOn: 'src/wallet/offline.rs Assets',
    value: { nia: null, uda: null, cfa: null, ifa: null, bfa: null },
  },
  {
    method: 'refresh',
    label: 'failures: unit, struct with u64, nested struct',
    basedOn: 'src/wallet/online.rs RefreshedTransfer',
    value: new Map([
      [
        7,
        {
          updatedStatus: 'Failed',
          failure: rgbLibError(
            'NoValidTransportEndpoint',
            'No valid transport endpoint found'
          ),
        },
      ],
      [
        8,
        {
          updatedStatus: null,
          failure: rgbLibError(
            'InsufficientBitcoins',
            'Insufficient bitcoins: needed: 1000, available: 500',
            { needed: 1000n, available: 500n }
          ),
        },
      ],
      [
        9,
        {
          updatedStatus: 'Failed',
          failure: rgbLibError(
            'InsufficientAssignments',
            'Insufficient assigned assets in asset rgb:handmade',
            {
              assetId: 'rgb:handmade',
              available: {
                fungible: 5n,
                nonFungible: false,
                inflation: 0n,
                link: true,
                mint: 2n ** 64n - 1n,
              },
            }
          ),
        },
      ],
    ]),
  },
  {
    method: 'getReceivedMint',
    label: 'checked mint, u64 above the safe range',
    basedOn: 'ReceivedMint[] (camelCase; u64 as BigInt)',
    value: [
      {
        opid: 'a'.repeat(64),
        lockId: 'b'.repeat(64),
        amount: 2n ** 64n - 1n,
        beforeBlock: 2n ** 53n + 1n,
        evmChainId: 42161n,
        bridgeContract: `0x${'c'.repeat(40)}`,
      },
    ],
  },
  {
    method: 'inspectConsignment',
    label: 'BFA mint: bridge, EVM reject list, media, mint metadata',
    basedOn:
      'inspectConsignment: receiver: received NIA consignment; rgb_lib_wasm_bindings.d.ts RgbGenesisInfo, RgbTransitionInfo',
    value: variant(inspection, (v) => {
      v.assetSchema = 'Bfa';
      Object.assign(v.genesis, {
        details: 'bridged',
        issuedSupply: null,
        bridgeLocation: { Evm: evm },
        rejectList: { Evm: { ...evm, chainId: U64_MAX } },
        media: [{ digest: 'ab'.repeat(32), mime: 'image/png' }],
        outputs: [output('MintRight', { isTerminal: false })],
      });
      const t = v.witnesses[0].operations[0].transitions[0];
      v.witnesses[0].closeMethod = 'TapretFirst';
      Object.assign(t, {
        type: 'Mint',
        inputs: [
          {
            opout: {
              opid: 'd'.repeat(64),
              assignmentType: 'MintRight',
              index: 0,
            },
            vin: null,
            assignment: null,
          },
        ],
        outputs: [
          output({ Fungible: U64_MAX }, { recipientId: 'bcrt:utxob:handmade' }),
          output('MintRight'),
        ],
        globals: [],
        metadata: [{ BeforeBlock: 2n ** 53n + 1n }],
      });
    }),
  },
  {
    method: 'inspectConsignment',
    label: 'IFA: URL reject list, link, every global',
    basedOn:
      'inspectConsignment: receiver: received NIA consignment; rgb_lib_wasm_bindings.d.ts TransitionGlobal, TransitionMetadata',
    value: variant(inspection, (v) => {
      v.assetSchema = 'Ifa';
      v.isTransfer = false;
      Object.assign(v.genesis, {
        maxSupply: U64_MAX,
        linkedFromContract: 'rgb:handmade-linked',
        rejectList: { Url: 'https://reject.example/list' },
      });
      const t = v.witnesses[0].operations[0].transitions[0];
      Object.assign(t, {
        type: 'Inflate',
        inputs: [
          {
            opout: {
              opid: 'e'.repeat(64),
              assignmentType: 'InflationRight',
              index: 2,
            },
            vin: 1,
            assignment: { InflationRight: 300n },
          },
        ],
        outputs: [output({ InflationRight: 100n }), output('LinkRight')],
        globals: [
          { IssuedSupply: 200n },
          { BurnedAsset: U64_MAX },
          { BurnedInflation: 7n },
          { BurnReason: 'ef'.repeat(32) },
          { LinkedToContract: 'rgb:handmade-linked' },
        ],
        metadata: [{ AllowedInflation: 100n }],
      });
    }),
  },
  {
    method: 'validateConsignment',
    label: 'every witness status and warning, a block hash, a BFA',
    basedOn:
      'validateConsignment: receiver: received NIA consignment; src/no_wallet/validation.rs WitnessValidationStatus, ValidationWarning',
    value: variant(validation, (v) => {
      v.assetSchema = 'Bfa';
      v.isTransfer = false;
      v.safeHeight = 4_294_967_295;
      const [mined] = v.witnesses;
      mined.status = {
        mined: {
          height: 1,
          timestamp: U64_MAX >> 12n,
          blockHash: 'ab'.repeat(32),
        },
      };
      v.witnesses = [
        mined,
        { txid: '01'.repeat(32), status: 'tentative', fromConsignment: true },
        { txid: '02'.repeat(32), status: 'ignored', fromConsignment: false },
        { txid: '03'.repeat(32), status: 'archived', fromConsignment: false },
      ];
      v.warnings = [
        { unsafeHistory: { txids: ['01'.repeat(32)] } },
        {
          invalidSpvProof: {
            bundleId: 'bundle:handmade',
            txid: '02'.repeat(32),
          },
        },
        { other: { details: 'a warning' } },
      ];
    }),
  },
];
