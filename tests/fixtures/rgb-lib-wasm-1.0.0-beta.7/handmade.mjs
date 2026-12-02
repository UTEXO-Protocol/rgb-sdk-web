// Handmade positive samples: shapes the stand could not produce, built from
// captured samples and the beta.7 Rust types at `meta.rustCommit`
// (src/wallet/offline.rs `Media`, `AssetBFA`, `PendingVanillaTx`; src/wallet/online.rs
// `RefreshedTransfer`, `AssignmentsCollection`; src/error.rs `Error`). The
// binding builds with `camel_case`, so structs with
// `cfg_attr(feature = "camel_case", …)` have camelCase fields; `Error` and
// `AssignmentsCollection` have no `rename_all` and stay snake_case.
// The inspection cases follow src/inspect.rs: its enums (`TransitionGlobal`,
// `TransitionMetadata`, `RgbBridgeLocationInfo`, `RgbRejectListInfo`) have
// no `rename_all`, so they are `{ Variant: value }`.
import * as inspectConsignment from './inspectConsignment.mjs';
import * as listAssets from './listAssets.mjs';
import { sample, U64_MAX, variant } from '../lib.mjs';

export const meta = {
  runtime: '@utexo/rgb-lib-wasm',
  version: '1.0.0-beta.5',
  source: 'handmade',
  rustCommit: 'dedab0f043e6c82da19eef2b8faebbdc52bac1db', // tag v1.0.0-beta.7
};

const assets = sample(listAssets, 'sender: with NIA and IFA');
const inspection = sample(
  inspectConsignment,
  'receiver: received NIA consignment'
);
const evm = { chainId: 42161n, address: `0x${'c'.repeat(40)}` };
const output = (assignment, extra = {}) => ({
  txid: undefined,
  vout: undefined,
  blinding: undefined,
  assignment,
  isConcealed: true,
  recipientId: undefined,
  isOurs: undefined,
  isTerminal: true,
  ...extra,
});

export const cases = [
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
    value: { nia: undefined, ifa: undefined, bfa: undefined },
  },
  {
    method: 'refresh',
    label: 'failures: unit, struct with u64, nested struct',
    basedOn: 'src/wallet/online.rs RefreshedTransfer',
    value: new Map([
      [7, { updatedStatus: 'Failed', failure: 'NoValidTransportEndpoint' }],
      [
        8,
        {
          updatedStatus: undefined,
          failure: { InsufficientBitcoins: { needed: 1000n, available: 500n } },
        },
      ],
      [
        9,
        {
          updatedStatus: 'Failed',
          failure: {
            InsufficientAssignments: {
              asset_id: 'rgb:handmade',
              available: {
                fungible: 5n,
                non_fungible: false,
                inflation: 0n,
                link: true,
                mint: 2n ** 64n - 1n,
              },
            },
          },
        },
      ],
    ]),
  },
  {
    method: 'getReceivedMint',
    label: 'checked mint, u64 above the safe range',
    basedOn: 'src/wallet/objects.rs ReceivedMint (camelCase; u64 as BigInt)',
    value: {
      opid: 'a'.repeat(64),
      lockId: 'b'.repeat(64),
      amount: 2n ** 64n - 1n,
      beforeBlock: 2n ** 53n + 1n,
      evmChainId: 42161n,
      bridgeContract: `0x${'c'.repeat(40)}`,
    },
  },
  {
    method: 'inspectConsignment',
    label: 'BFA mint: bridge, EVM reject list, media, mint metadata',
    basedOn:
      'inspectConsignment: receiver: received NIA consignment; src/inspect.rs RgbGenesisInfo, RgbTransitionInfo',
    value: variant(inspection, (v) => {
      v.assetSchema = 'Bfa';
      Object.assign(v.genesis, {
        details: 'bridged',
        issuedSupply: undefined,
        bridgeLocation: { Evm: evm },
        rejectList: { Evm: { ...evm, chainId: U64_MAX } },
        media: [{ digest: 'ab'.repeat(32), mime: 'image/png' }],
        outputs: [output('MintRight', { isTerminal: false })],
      });
      const t = v.witnesses[0].operations[0].transitions[0];
      v.witnesses[0].closeMethod = 'tapretFirst';
      Object.assign(t, {
        type: 'Mint',
        inputs: [
          {
            opout: {
              opid: 'd'.repeat(64),
              assignmentType: 'MintRight',
              index: 0,
            },
            vin: undefined,
            assignment: undefined,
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
      'inspectConsignment: receiver: received NIA consignment; src/inspect.rs TransitionGlobal, TransitionMetadata',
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
    method: 'validateConsignmentOffchain',
    label: 'invalid',
    basedOn: 'src/wallet/rust_only.rs validate_consignment_offchain',
    value: {
      valid: false,
      warnings: undefined,
      error: 'invalid',
      details: 'the consignment breaks a rule',
    },
  },
  {
    method: 'validateConsignmentOffchain',
    label: 'BFA mint: checked only online',
    basedOn: 'src/wallet/rust_only.rs validate_consignment_offchain',
    value: {
      valid: false,
      warnings: undefined,
      error: 'external_anchors',
      details: '1 mint claim(s) to check online',
    },
  },
  {
    method: 'validateConsignmentOffchain',
    label: 'valid with a warning',
    basedOn: 'src/wallet/rust_only.rs validate_consignment_offchain',
    value: {
      valid: true,
      warnings: ['a warning'],
      error: undefined,
      details: undefined,
    },
  },
];
