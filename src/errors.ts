// Public errors: RgbLibWebError, its codes, and the mapping to them of runtime
// rejections (by the generated message table) and core validation errors.
// Shared by every layer. Ported from `@utexo/rgb-sdk-rn` (`wallet-errors.ts`,
// `rgb-lib/errors.ts`).

import { isEngineError, SDKError } from '@utexo/rgb-sdk-core';
import type {
  EngineError,
  WalletProtocol,
  WalletSettingMismatchError,
} from '@utexo/rgb-sdk-core';
import { RGB_LIB_MESSAGES } from './runtime/rgb-lib-messages.generated.js';

export type RgbLibWebErrorCode =
  | 'WALLET_NOT_INITIALIZED'
  | 'WALLET_OFFLINE'
  | 'WALLET_STOPPING'
  | 'WALLET_INVALID_STATE'
  | 'WALLET_DISPOSED'
  | 'WALLET_CONFIG_MISMATCH'
  /**
   * The wallet, or the backup being restored, was created with another value
   * of a fixed setting: an `RgbLibWebSettingMismatchError` (core
   * `WalletSettingMismatchError`) with `setting`, `expected` and `provided`.
   */
  | 'WALLET_SETTING_MISMATCH'
  /** The wallet is open in another tab or instance (its Web Lock is held). */
  | 'WALLET_STORAGE_IN_USE'
  /** The caller's `AbortSignal` fired; the wallet is as before the call. */
  | 'ABORTED'
  | 'INVALID_CONFIG'
  | 'KEYS_UNAVAILABLE'
  | 'INVALID_AMOUNT'
  | 'AMOUNT_OVERFLOW'
  | 'FEE_RATE_UNSUPPORTED'
  | 'INVALID_NATIVE_RESPONSE'
  | 'UNSUPPORTED_CAPABILITY'
  | 'ASSET_NOT_FOUND'
  /** No unique consignment for the transfer or receive (as on React Native). */
  | 'CONSIGNMENT_NOT_FOUND'
  | 'INVALID_PARAMS'
  | 'INSUFFICIENT_FUNDS'
  /**
   * A send whose end failed to post a consignment after its signed TX was
   * registered: the sender proxy revoked the TX, so this send can never
   * complete and ending it again is refused. Begin a new send.
   */
  | 'SEND_CANCELLED'
  | 'NATIVE_ERROR';

const PROTOCOL = 'RGB_L1';

/**
 * Errors are recognized by shape with core's `isEngineError()`, never by
 * class: `instanceof` fails across duplicated SDK copies.
 */
export class RgbLibWebError extends SDKError implements EngineError {
  // Always own properties, even when undefined: isEngineError() checks them.
  readonly operation: string | undefined;
  readonly protocol: WalletProtocol | undefined;

  constructor(
    readonly code: RgbLibWebErrorCode,
    message: string,
    operation?: string,
    cause?: Error
  ) {
    super(message, code, undefined, cause);
    this.operation = operation;
    this.protocol = PROTOCOL;
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'RgbLibWebError';
  }
}

/**
 * `WALLET_SETTING_MISMATCH` (core `WalletSettingMismatchError`): rgb-lib's
 * `WalletSettingMismatch`, or a restore the SDK refuses for the same reason.
 * `setting` is the config option (`reuseAddresses`, `reuseColoredAddresses`)
 * or else rgb-lib's snake_case name; `expected` is the stored value and
 * `provided` the given one, as text (`"true"`). The original runtime error,
 * if any, is the `cause`. Find it in a cause chain with core's
 * `findWalletSettingMismatch()`.
 */
export class RgbLibWebSettingMismatchError
  extends RgbLibWebError
  implements WalletSettingMismatchError
{
  declare readonly code: 'WALLET_SETTING_MISMATCH';

  constructor(
    readonly setting: string,
    readonly expected: string,
    readonly provided: string,
    message: string,
    operation?: string,
    cause?: Error
  ) {
    super('WALLET_SETTING_MISMATCH', message, operation, cause);
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = 'RgbLibWebSettingMismatchError';
  }
}

/** rgb-lib's wallet manifest fields, by the config option that sets them. */
const SETTING_OPTIONS: Readonly<Record<string, string>> = {
  address_reuse_vanilla: 'reuseAddresses',
  address_reuse_colored_auto: 'reuseColoredAddresses',
};

/** The config options rgb-lib stores with the wallet (core `AddressReuseOptions`). */
export type AddressReuseOption = 'reuseAddresses' | 'reuseColoredAddresses';

/**
 * rgb-lib-wasm's `WalletSettingMismatch`, with the setting under its config
 * option name; `undefined` for any other value.
 */
export function wasmSettingMismatch(
  error: unknown
): { setting: string; expected: string; provided: string } | undefined {
  const e = error as Record<string, unknown> | null;
  if (
    e === null ||
    typeof e !== 'object' ||
    e.code !== 'WalletSettingMismatch' ||
    typeof e.setting !== 'string' ||
    typeof e.expected !== 'string' ||
    typeof e.provided !== 'string'
  )
    return undefined;
  return {
    setting: SETTING_OPTIONS[e.setting] ?? e.setting,
    expected: e.expected,
    provided: e.provided,
  };
}

/** The public error of a setting mismatch. */
export function settingMismatchError(
  mismatch: { setting: string; expected: string; provided: string },
  operation?: string,
  cause?: unknown
): RgbLibWebSettingMismatchError {
  const { setting, expected, provided } = mismatch;
  const option = Object.values(SETTING_OPTIONS).includes(setting);
  return new RgbLibWebSettingMismatchError(
    setting,
    expected,
    provided,
    `The wallet was created with ${setting}: ${expected}, this call has ${provided}; ` +
      (option
        ? `the value is fixed when a wallet is created: pass ${setting}: ${expected} or leave it out`
        : 'the value is fixed when a wallet is created'),
    operation,
    asCause(cause)
  );
}

/** A rejection value that is not an `Error` (rgb-lib-wasm before beta.8 threw strings), kept whole. */
export class WasmRejection extends Error {
  constructor(readonly rejection: unknown) {
    super(typeof rejection === 'string' ? rejection : messageOf(rejection));
    this.name = 'WasmRejection';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function messageOf(value: unknown): string {
  const message = (value as { message?: unknown } | null)?.message;
  return typeof message === 'string' ? message : String(value);
}

export function asCause(value: unknown): Error | undefined {
  if (value === undefined) return undefined;
  return value instanceof Error ? value : new WasmRejection(value);
}

/**
 * The code of a beta.8 error message: the rgb-sdk-rn variant rules, applied
 * by scripts/rgb-lib-errors.mjs. A text the table does not know, such as a
 * changed text in another runtime version, is NATIVE_ERROR.
 */
export function rgbLibWasmErrorCode(message: string): RgbLibWebErrorCode {
  const row = RGB_LIB_MESSAGES.find(([, , pattern]) => pattern.test(message));
  return row?.[1] ?? 'NATIVE_ERROR';
}

/**
 * The runtime refused to end a transfer that is no longer waiting for it. The
 * generated table lists only variants with their own public code, so this is
 * the beta.9 text (as beta.8) of `CannotEndTransfer` (pinned by `tests/fixtures/error-texts`).
 */
export function isCannotEndTransfer(error: unknown): boolean {
  return /^Transfer cannot be ended: /.test(messageOf(error));
}

/** A WASM rejection as an engine error; engine errors pass through. */
export function toBackendError(error: unknown, operation: string): EngineError {
  if (isEngineError(error)) return error;
  const mismatch = wasmSettingMismatch(error);
  if (mismatch) return settingMismatchError(mismatch, operation, error);
  const message = messageOf(error);
  const code = rgbLibWasmErrorCode(message);
  return new RgbLibWebError(
    code,
    code === 'UNSUPPORTED_CAPABILITY'
      ? `${operation} needs the mnemonic; this RGB_L1 wallet was opened watch-only from public keys`
      : message || 'RGB Lib operation failed',
    operation,
    asCause(error)
  );
}

/** An engine error under the public operation name; the original is not mutated. */
export function withOperation(
  error: EngineError,
  operation: string
): EngineError {
  if (error.operation === operation && error.protocol === PROTOCOL)
    return error;
  const cause =
    error instanceof RgbLibWebError && error.cause instanceof Error
      ? error.cause
      : asCause(error);
  // The details are own properties: they go with it.
  const m = error as Partial<WalletSettingMismatchError>;
  if (
    error.code === 'WALLET_SETTING_MISMATCH' &&
    typeof m.setting === 'string' &&
    typeof m.expected === 'string' &&
    typeof m.provided === 'string'
  )
    return new RgbLibWebSettingMismatchError(
      m.setting,
      m.expected,
      m.provided,
      error.message,
      operation,
      cause
    );
  return new RgbLibWebError(
    // A code from another copy is kept even if this copy does not list it.
    error.code as RgbLibWebErrorCode,
    error.message,
    operation,
    cause
  );
}

/**
 * The error a public operation rejects with, applied once at the public
 * boundary: engine errors get the operation name, core `ValidationError`s
 * become `INVALID_PARAMS`, anything else is mapped like a WASM rejection.
 */
export function toPublicError(error: unknown, operation: string): EngineError {
  if (isEngineError(error)) return withOperation(error, operation);
  const value = error as { code?: unknown; message?: unknown } | null;
  if (value?.code === 'VALIDATION_ERROR' && typeof value.message === 'string') {
    return new RgbLibWebError(
      'INVALID_PARAMS',
      value.message,
      operation,
      asCause(error)
    );
  }
  return toBackendError(error, operation);
}

/**
 * A synchronous throw while a public operation reads its arguments, before
 * admission. Errors without a code (a `TypeError`, a throwing getter) are
 * `INVALID_PARAMS` with the original as cause.
 */
export function toArgumentError(
  error: unknown,
  operation: string
): EngineError {
  const value = error as { code?: unknown } | null;
  if (isEngineError(error) || value?.code === 'VALIDATION_ERROR')
    return toPublicError(error, operation);
  return new RgbLibWebError(
    'INVALID_PARAMS',
    `Invalid arguments for ${operation}`,
    operation,
    asCause(error)
  );
}

/** Rejects `operation` because this runtime cannot perform it (ADR-0001). */
export function unsupported(
  operation: string,
  detail?: string
): RgbLibWebError {
  return new RgbLibWebError(
    'UNSUPPORTED_CAPABILITY',
    `${operation} is not supported by the rgb-lib-wasm engine${detail ? `: ${detail}` : ''}`,
    operation
  );
}
