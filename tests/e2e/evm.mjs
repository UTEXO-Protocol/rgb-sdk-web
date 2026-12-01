/**
 * A test bridge on a local anvil (RGB_E2E_EVM, chain 31337), for mints. Its
 * bytecode and calls are those of the rgb-lib-wasm mint tests.
 */
import { randomBytes } from 'node:crypto';

export const EVM_URL = process.env.RGB_E2E_EVM ?? 'http://127.0.0.1:8545';
export const EVM_CHAIN_ID = '31337';

/** The first account of anvil, unlocked. */
const ACCOUNT = '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266';

async function rpc(method, params = []) {
  const res = await fetch(EVM_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(5000),
  });
  const { result, error } = await res.json();
  if (error) throw new Error(`${method}: ${error.message}`);
  return result;
}

export async function evmUp() {
  try {
    return (await rpc('eth_chainId')) === '0x7a69';
  } catch {
    return false;
  }
}

export const evmBlock = async () => Number(await rpc('eth_blockNumber'));

/**
 * Puts a bridge at a new address. A call of 100 bytes (selector, lock ID,
 * amount, word) stores the word; any other call reads it, as `getFundsInBlock`.
 */
export async function deployBridge() {
  const address = `0x${randomBytes(20).toString('hex')}`;
  await rpc('anvil_setCode', [
    address,
    '0x36606414601c576040600460003760406000205460005260206000f35b6044356040600460003760406000205500',
  ]);
  return address;
}

/** Records the lock of `amount` under `lockId` and finalizes its block. */
export async function lockFunds(bridge, lockId, amount) {
  const word = (n) => BigInt(n).toString(16).padStart(64, '0');
  const key = lockId + word(amount);
  const stored = word((await evmBlock()) + 1);
  const tx = await rpc('eth_sendTransaction', [
    { from: ACCOUNT, to: bridge, data: `0x00000000${key}${stored}` },
  ]);
  // anvil answers before it mines the transaction.
  for (let i = 0; !(await rpc('eth_getTransactionReceipt', [tx])); i++) {
    if (i === 50) throw new Error('the lock transaction was not mined');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const read = await rpc('eth_call', [
    { to: bridge, data: `0x2ce06e2d${key}` },
    'latest',
  ]);
  if (read !== `0x${stored}`)
    throw new Error(`the lock was not stored: ${read}`);
  await rpc('anvil_mine', ['0x50']);
}
