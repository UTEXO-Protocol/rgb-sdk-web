/** Helpers for handmade fixtures: pick a captured sample, copy it exactly. */

export function sample(mod, label) {
  const found = mod.samples.find((s) => s.label === label);
  if (!found)
    throw new Error(`no captured sample "${label}" in ${mod.meta.method}`);
  return found.value;
}

/**
 * A deep copy that keeps BigInt, Map and undefined keys, and the own
 * properties of an `Error` (rgb-lib-wasm 1.0.0-beta.8 errors carry `code` and
 * their fields there; structuredClone would drop them).
 */
export function copy(value) {
  if (value instanceof Error) {
    const error = new Error(value.message);
    for (const [k, v] of Object.entries(value)) error[k] = copy(v);
    return error;
  }
  if (value instanceof Map)
    return new Map([...value].map(([k, v]) => [copy(k), copy(v)]));
  if (Array.isArray(value)) return value.map(copy);
  if (value !== null && typeof value === 'object') {
    if (Object.getPrototypeOf(value) !== Object.prototype)
      return structuredClone(value);
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, copy(v)])
    );
  }
  return value;
}

/** `copy(value)`, then `edit(clone)`; returns the clone. */
export function variant(value, edit) {
  const clone = copy(value);
  edit(clone);
  return clone;
}

export const U64_MAX = 2n ** 64n - 1n;
export const I64_MIN = -(2n ** 63n);
export const SAFE_LIMIT = 2n ** 53n;
