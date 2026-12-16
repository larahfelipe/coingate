import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { resetHostPauses } from '../../http';
import { ethCallBatch, isRpcRevert, toAddress, toInt24, toUint } from '../rpc';
import { readUniswapV3PoolState } from '../uniswap-v3';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetHostPauses();
});

const wordHex = (value: bigint) =>
  `0x${BigInt.asUintN(256, value).toString(16).padStart(64, '0')}`;

const addressWord = (address: string) =>
  `0x${address.slice(2).toLowerCase().padStart(64, '0')}`;

describe('EVM RPC batching and Uniswap V3 decoding', () => {
  it('decodes ABI uint, signed int24 ticks, and validates address padding', () => {
    assert.equal(toUint(wordHex(42n).slice(2)), 42n);
    assert.equal(toInt24(wordHex(-887_272n).slice(2)), -887_272n);
    assert.equal(toInt24(wordHex(200n).slice(2)), 200n);
    // Reject non-canonical words whose upper bits are not sign-extended.
    assert.equal(toInt24(wordHex((1n << 24n) + 10n).slice(2)), null);

    const valid = '0x1F98431c8aD98523631AE4a59f267346ea31F984';
    assert.equal(toAddress(addressWord(valid).slice(2)), valid.toLowerCase());
    // Reject non-zero upper 12 bytes
    assert.equal(toAddress(`000000000000000000000001${valid.slice(2)}`), null);
  });

  it('classifies EVM revert/execution errors without swallowing node errors', () => {
    assert.equal(isRpcRevert({ code: 3, message: 'execution reverted' }), true);
    assert.equal(
      isRpcRevert({ code: -32015, message: 'VM execution error.' }),
      true,
    );
    assert.equal(
      isRpcRevert({ code: -32000, message: 'invalid opcode: INVALID' }),
      true,
    );
    assert.equal(
      isRpcRevert({ code: -32603, message: 'internal error' }),
      false,
    );
    assert.equal(
      isRpcRevert({
        code: -32000,
        message: 'execution aborted (timeout = 5s)',
      }),
      false,
    );
  });

  it('reorders JSON-RPC 2.0 batch responses by id', async () => {
    globalThis.fetch = async () =>
      Response.json([
        { jsonrpc: '2.0', id: 1, result: wordHex(200n) },
        { jsonrpc: '2.0', id: 0, result: wordHex(100n) },
      ]);

    const [first, second] = await ethCallBatch('https://rpc.test', [
      { to: '0x0000000000000000000000000000000000000001', data: '0x01' },
      { to: '0x0000000000000000000000000000000000000002', data: '0x02' },
    ]);
    assert.equal(toUint(first![0]!), 100n);
    assert.equal(toUint(second![0]!), 200n);
  });

  it('reads Uniswap V3 pool state in 2 JSON-RPC batch calls and extracts protocol fee', async () => {
    const factory = '0x1f98431c8ad98523631ae4a59f267346ea31f984';
    const pool = '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640';
    const token0 = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'; // USDC (6)
    const token1 = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'; // WETH (18)

    // sqrtPriceX96 corresponding to ~1/2000 in token1/token0 raw units
    const sqrtPriceX96 = BigInt(Math.round(Math.sqrt(1e12 / 2_000) * 2 ** 96));
    const slot0Hex =
      '0x' +
      [
        wordHex(sqrtPriceX96).slice(2),
        wordHex(200_310n).slice(2), // tick
        wordHex(0n).slice(2),
        wordHex(1n).slice(2),
        wordHex(1n).slice(2),
        wordHex(BigInt(4 | (5 << 4))).slice(2), // share0=1/4, share1=1/5
        wordHex(1n).slice(2),
      ].join('');

    let postCount = 0;
    globalThis.fetch = async (_url, init) => {
      postCount += 1;
      const batch = JSON.parse(String(init?.body)) as { id: number }[];
      if (postCount === 1) {
        assert.equal(batch.length, 4);
        return Response.json([
          { jsonrpc: '2.0', id: 0, result: addressWord(factory) },
          { jsonrpc: '2.0', id: 1, result: addressWord(token0) },
          { jsonrpc: '2.0', id: 2, result: addressWord(token1) },
          { jsonrpc: '2.0', id: 3, result: wordHex(500n) },
        ]);
      }
      assert.equal(batch.length, 6);
      return Response.json([
        { jsonrpc: '2.0', id: 0, result: addressWord(pool) },
        { jsonrpc: '2.0', id: 1, result: wordHex(10n) },
        { jsonrpc: '2.0', id: 2, result: slot0Hex },
        { jsonrpc: '2.0', id: 3, result: wordHex(10n ** 18n) },
        { jsonrpc: '2.0', id: 4, result: wordHex(18n) }, // base = WETH
        { jsonrpc: '2.0', id: 5, result: wordHex(6n) }, // quote = USDC
      ]);
    };

    const result = await readUniswapV3PoolState('eth', pool, token1, token0);
    assert.equal(postCount, 2);
    assert.equal(result.status, 'supported');
    if (result.status === 'supported') {
      assert.equal(result.feeRate, 0.0005);
      assert.equal(result.tickSpacing, 10);
      assert.equal(result.tick, 200_310);
      // base is token1 -> base gets share1 (1/5 = 0.2), quote gets share0 (1/4 = 0.25)
      assert.equal(result.protocolFeeShare.base, 0.2);
      assert.equal(result.protocolFeeShare.quote, 0.25);
    }
  });

  it('rejects non-V3 contracts in a single HTTP batch request', async () => {
    let postCount = 0;
    globalThis.fetch = async () => {
      postCount += 1;
      return Response.json([
        {
          jsonrpc: '2.0',
          id: 0,
          error: { code: -32000, message: 'invalid opcode' },
        },
        {
          jsonrpc: '2.0',
          id: 1,
          error: { code: -32000, message: 'invalid opcode' },
        },
        {
          jsonrpc: '2.0',
          id: 2,
          error: { code: -32000, message: 'invalid opcode' },
        },
        {
          jsonrpc: '2.0',
          id: 3,
          error: { code: -32000, message: 'invalid opcode' },
        },
      ]);
    };

    const result = await readUniswapV3PoolState(
      'eth',
      '0x0000000000000000000000000000000000000001',
      '0x0000000000000000000000000000000000000002',
      '0x0000000000000000000000000000000000000003',
    );
    assert.equal(postCount, 1);
    assert.deepEqual(result, { status: 'unsupported', reason: 'contract' });
  });

  it('rejects duplicate batch IDs and simultaneous result+error items', async () => {
    globalThis.fetch = async () =>
      Response.json([
        { jsonrpc: '2.0', id: 0, result: wordHex(1n) },
        { jsonrpc: '2.0', id: 0, result: wordHex(2n) },
      ]);
    await assert.rejects(
      () =>
        ethCallBatch('https://rpc.test', [
          { to: '0x0000000000000000000000000000000000000001', data: '0x01' },
          { to: '0x0000000000000000000000000000000000000002', data: '0x02' },
        ]),
      /invalid or duplicate id/,
    );

    globalThis.fetch = async () =>
      Response.json([
        {
          jsonrpc: '2.0',
          id: 0,
          result: wordHex(1n),
          error: { code: 3, message: 'execution reverted' },
        },
      ]);
    await assert.rejects(() =>
      ethCallBatch('https://rpc.test', [
        { to: '0x0000000000000000000000000000000000000001', data: '0x01' },
      ]),
    );
  });
});
