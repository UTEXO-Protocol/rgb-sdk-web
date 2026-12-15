/**
 * Raw capture for fixtures (ADR-0002 step 0): a runtime that forwards to the
 * real `@utexo/rgb-lib-wasm` and records each `Wallet` result, each
 * `Invoice.invoiceData()` and the wallet-less consignment functions
 * (inspection and validation)
 * before RgbLibWeb decodes them — so before any
 * JSON step. Values are kept as source text (`toSource`), with their types.
 */
import { describeTypes, toSource } from '../../fixtures/source.mjs';

/** Not values the engine decodes: handles, PSBTs, void. */
const SKIP = new Set(['free', 'flush', 'sync', 'goOnline', 'signPsbt']);

export function recordingRuntime(mod, sink) {
  const record = (method, value) => {
    try {
      sink({
        method,
        ok: true,
        source: toSource(value),
        types: describeTypes(value),
      });
    } catch (error) {
      // writeFixtures() fails on this unless the method is in ALLOWED_SKIPS.
      sink({ method, ok: true, skipped: String(error?.message ?? error) });
    }
  };
  const fail = (method, error) =>
    sink({
      method,
      ok: false,
      error:
        typeof error === 'string' ? error : String(error?.message ?? error),
      errorKind:
        typeof error === 'string'
          ? 'string'
          : (error?.constructor?.name ?? typeof error),
    });

  /** A runtime function without a wallet, recorded like a wallet method. */
  const recordSync = (method, call) => {
    let value;
    try {
      value = call();
    } catch (error) {
      fail(method, error);
      throw error;
    }
    record(method, value);
    return value;
  };

  const wrapWallet = (wallet) =>
    new Proxy(wallet, {
      get(target, prop) {
        const member = target[prop];
        if (typeof member !== 'function') return member;
        if (SKIP.has(prop)) return member.bind(target);
        return (...args) => {
          let result;
          try {
            result = member.apply(target, args);
          } catch (error) {
            fail(prop, error);
            throw error;
          }
          if (result instanceof Promise) {
            return result.then(
              (value) => {
                record(prop, value);
                return value;
              },
              (error) => {
                fail(prop, error);
                throw error;
              }
            );
          }
          record(prop, result);
          return result;
        };
      },
    });

  return {
    Wallet: {
      create: async (walletData, keys) =>
        wrapWallet(await mod.Wallet.create(walletData, keys)),
    },
    // Called with `new`; returning an object replaces the instance.
    Invoice: function Invoice(invoice) {
      const real = new mod.Invoice(invoice);
      return {
        invoiceData() {
          try {
            const data = real.invoiceData();
            record('invoiceData', data);
            return data;
          } catch (error) {
            fail('invoiceData', error);
            throw error;
          }
        },
        free: () => real.free(),
      };
    },
    restoreKeys: (network, mnemonic, witnessVersion) =>
      mod.restoreKeys(network, mnemonic, witnessVersion),
    inspectConsignment: (bytes, bundleFilter) =>
      recordSync('inspectConsignment', () =>
        mod.inspectConsignment(bytes, bundleFilter)
      ),
    validateConsignment: async (...args) => {
      try {
        const value = await mod.validateConsignment(...args);
        record('validateConsignment', value);
        return value;
      } catch (error) {
        fail('validateConsignment', error);
        throw error;
      }
    },
    checkIndexerUrl: async (indexerUrl, network) => {
      try {
        const value = await mod.checkIndexerUrl(indexerUrl, network);
        record('checkIndexerUrl', value);
        return value;
      } catch (error) {
        fail('checkIndexerUrl', error);
        throw error;
      }
    },
  };
}
