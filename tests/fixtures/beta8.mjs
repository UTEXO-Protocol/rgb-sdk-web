/**
 * The beta.7 fixtures in the shapes of @utexo/rgb-lib-wasm 1.0.0-beta.8, until
 * they are captured again from beta.8 (`npm run capture:fixtures`). Only what
 * beta.8 changed in the values the engine reads is converted:
 *
 * - a refresh failure is a JS `Error` (`code` = variant, fields in camelCase,
 *   `AssignmentsCollection` in camelCase), not a serde enum;
 * - `getReceivedMint` is a list (one mint per transfer), not an Option;
 * - a `Transaction` has no `pending`; a `Transfer` has no `consignmentPath`
 *   and has `receiveAmountPolicy`;
 * - `validateConsignmentOffchain` is gone, so its samples and cases are left
 *   out.
 *
 * Values of the wrong type are kept as they are: they are negative cases.
 */
import { rgbLibError } from '../fake-rgb-lib-wasm.mjs';

const camel = (name) => name.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());

/** beta.8 renamed this field: `code` is the variant of every error. */
const RENAMED = { ProxyJsonRpcError: { code: 'jsonRpcCode' } };

function field(variant, key, value) {
  const name = RENAMED[variant]?.[key] ?? camel(key);
  if (key === 'available' && value && typeof value === 'object') {
    // AssignmentsCollection: camelCase in beta.8.
    return [
      name,
      Object.fromEntries(Object.entries(value).map(([k, v]) => [camel(k), v])),
    ];
  }
  return [name, value];
}

function failure(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return rgbLibError(value, value);
  if (typeof value !== 'object') return value;
  const entries = Object.entries(value);
  if (entries.length !== 1) return value;
  const [variant, fields] = entries[0];
  if (fields === null || typeof fields !== 'object') return value;
  return rgbLibError(
    variant,
    variant,
    Object.fromEntries(
      Object.entries(fields).map(([k, v]) => field(variant, k, v))
    )
  );
}

function transfer(value) {
  if (value === null || typeof value !== 'object') return value;
  const { consignmentPath: _, ...rest } = value;
  return { ...rest, receiveAmountPolicy: null };
}

const CONVERT = {
  refresh: (value) =>
    value instanceof Map
      ? new Map(
          [...value].map(([k, v]) => [
            k,
            v && typeof v === 'object'
              ? { ...v, failure: failure(v.failure) }
              : v,
          ])
        )
      : value,
  getReceivedMint: (value) =>
    value === null || value === undefined ? [] : [value],
  listTransactions: (value) =>
    Array.isArray(value)
      ? value.map((t) => {
          if (t === null || typeof t !== 'object') return t;
          const { pending: _, ...rest } = t;
          return rest;
        })
      : value,
  listTransfers: (value) =>
    Array.isArray(value) ? value.map(transfer) : value,
};

/** One value of `method`, in its beta.8 shape. */
export function toBeta8(method, value) {
  return CONVERT[method] ? CONVERT[method](value) : value;
}

const GONE = new Set(['validateConsignmentOffchain']);

/** The loaded fixture modules, with every value in its beta.8 shape. */
export function adaptFixtures(mods) {
  const out = {};
  for (const [file, mod] of Object.entries(mods)) {
    if (GONE.has(file)) continue;
    if (mod.cases) {
      out[file] = {
        ...mod,
        cases: mod.cases
          .filter((c) => !GONE.has(c.method))
          .map((c) => ({ ...c, value: toBeta8(c.method, c.value) })),
      };
    } else if (mod.samples && file !== 'errors') {
      out[file] = {
        ...mod,
        samples: mod.samples.map((s) => ({
          ...s,
          value: toBeta8(file, s.value),
        })),
      };
    } else {
      out[file] = mod;
    }
  }
  return out;
}
