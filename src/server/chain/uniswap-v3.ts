import { cacheLife } from 'next/cache';

import { type PoolStateResult, type PoolStateUnsupportedReason } from '@/types';

import { CACHE_LIFE } from '../cache';
import { EVM_ADDRESS, EVM_NETWORKS, isEvmNetwork } from './networks';
import { ethCallBatch, toAddress, toInt24, toUint } from './rpc';

const SELECTORS = {
  factory: '0xc45a0155',
  token0: '0x0dfe1681',
  token1: '0xd21220a7',
  fee: '0xddca3f43',
  tickSpacing: '0xd0c93a7c',
  slot0: '0x3850c7bd',
  liquidity: '0x1a686502',
  decimals: '0x313ce567',
  getPool: '0x1698ee82',
} as const;

const Q96 = 2 ** 96;
const SLOT0_WORDS = 7;
const MAX_DECIMALS = 36;
const MAX_FEE_UNITS = 1_000_000n;
const MAX_UINT128 = (1n << 128n) - 1n;
const MAX_TICK = 887_272;
const MIN_SQRT_RATIO = 4295128739n;
const MAX_SQRT_RATIO = 1461446703485210103287273052203988822378723970342n;

export const UNISWAP_V3_NETWORK_NAMES = Object.values(EVM_NETWORKS).map(
  (network) => network.name,
);

const unsupported = (reason: PoolStateUnsupportedReason): PoolStateResult => ({
  status: 'unsupported',
  reason,
});

const isValidProtocolFeeNibble = (nibble: number) =>
  nibble === 0 || (nibble >= 4 && nibble <= 10);

const protocolShare = (denominator: number) =>
  denominator === 0 ? 0 : 1 / denominator;

const encodeWord = (value: bigint | string) =>
  (typeof value === 'string' ? value.slice(2) : value.toString(16)).padStart(
    64,
    '0',
  );

export async function readUniswapV3PoolState(
  network: keyof typeof EVM_NETWORKS,
  address: string,
  base: string,
  quote: string,
): Promise<PoolStateResult> {
  const chain = EVM_NETWORKS[network];
  const factoryAddress = chain.uniswapV3Factory.toLowerCase();
  const pauseKey = `rpc:${network}`;
  const word = (words: string[] | null | undefined) =>
    words && words.length === 1 ? words[0] : undefined;

  const [factoryWords, t0Words, t1Words, feeWords] = await ethCallBatch(
    chain.rpcUrl,
    [
      { to: address, data: SELECTORS.factory },
      { to: address, data: SELECTORS.token0 },
      { to: address, data: SELECTORS.token1 },
      { to: address, data: SELECTORS.fee },
    ],
    pauseKey,
  );

  const factoryWord = word(factoryWords);
  const t0 = word(t0Words);
  const t1 = word(t1Words);
  const feeWord = word(feeWords);

  if (!factoryWord || !t0 || !t1 || !feeWord) return unsupported('contract');
  if (toAddress(factoryWord) !== factoryAddress) return unsupported('contract');

  const token0 = toAddress(t0);
  const token1 = toAddress(t1);
  if (!token0 || !token1) return unsupported('contract');

  const baseIsToken0 = token0 === base && token1 === quote;
  if (!baseIsToken0 && !(token0 === quote && token1 === base)) {
    return unsupported('contract');
  }

  const feeUnits = toUint(feeWord);
  if (feeUnits === 0n || feeUnits > MAX_FEE_UNITS) {
    return unsupported('contract');
  }

  const [registered, tickSpacing, slot0, liquidity, baseDec, quoteDec] =
    await ethCallBatch(
      chain.rpcUrl,
      [
        {
          to: factoryAddress,
          data: `${SELECTORS.getPool}${encodeWord(token0)}${encodeWord(token1)}${encodeWord(feeUnits)}`,
        },
        { to: address, data: SELECTORS.tickSpacing },
        { to: address, data: SELECTORS.slot0 },
        { to: address, data: SELECTORS.liquidity },
        { to: base, data: SELECTORS.decimals },
        { to: quote, data: SELECTORS.decimals },
      ],
      pauseKey,
    );

  const registeredWord = word(registered);
  const spacingWord = word(tickSpacing);
  const liquidityWord = word(liquidity);
  const baseWord = word(baseDec);
  const quoteWord = word(quoteDec);

  if (
    !registeredWord ||
    toAddress(registeredWord) !== address ||
    !spacingWord ||
    !liquidityWord ||
    !baseWord ||
    !quoteWord ||
    !slot0 ||
    slot0.length !== SLOT0_WORDS
  ) {
    return unsupported('contract');
  }

  const sqrtPriceX96 = toUint(slot0[0]!);
  if (sqrtPriceX96 === 0n) return unsupported('uninitialized');
  if (sqrtPriceX96 < MIN_SQRT_RATIO || sqrtPriceX96 > MAX_SQRT_RATIO) {
    return unsupported('contract');
  }

  const rawBaseDecimals = toUint(baseWord);
  const rawQuoteDecimals = toUint(quoteWord);
  const rawSpacing = toInt24(spacingWord);
  const rawTick = toInt24(slot0[1]!);
  const rawLiquidity = toUint(liquidityWord);
  const rawFeeProtocol = toUint(slot0[5]!);

  if (
    rawBaseDecimals > BigInt(MAX_DECIMALS) ||
    rawQuoteDecimals > BigInt(MAX_DECIMALS) ||
    rawSpacing === null ||
    rawTick === null ||
    rawLiquidity > MAX_UINT128 ||
    rawFeeProtocol > 0xffn
  ) {
    return unsupported('contract');
  }

  const baseDecimals = Number(rawBaseDecimals);
  const quoteDecimals = Number(rawQuoteDecimals);
  const spacing = Number(rawSpacing);
  const tick = Number(rawTick);
  const feeProtocol = Number(rawFeeProtocol);
  const nibble0 = feeProtocol % 16;
  const nibble1 = feeProtocol >> 4;

  if (
    spacing <= 0 ||
    spacing > MAX_TICK ||
    Math.abs(tick) > MAX_TICK ||
    !isValidProtocolFeeNibble(nibble0) ||
    !isValidProtocolFeeNibble(nibble1)
  ) {
    return unsupported('contract');
  }

  const share0 = protocolShare(nibble0);
  const share1 = protocolShare(nibble1);
  const sqrtPrice = Number(sqrtPriceX96) / Q96;

  return {
    status: 'supported',
    protocol: 'Uniswap V3',
    chainName: chain.name,
    contractUrl: `${chain.explorer}/address/${address}#readContract`,
    baseDecimals,
    quoteDecimals,
    feeRate: Number(feeUnits) / 1_000_000,
    protocolFeeShare: baseIsToken0
      ? { base: share0, quote: share1 }
      : { base: share1, quote: share0 },
    tickSpacing: spacing,
    tick,
    sqrtPrice: baseIsToken0 ? sqrtPrice : 1 / sqrtPrice,
    liquidity: Number(rawLiquidity),
    fetchedAt: Date.now(),
  };
}

async function getUniswapV3PoolStateCached(
  network: keyof typeof EVM_NETWORKS,
  address: string,
  base: string,
  quote: string,
): Promise<PoolStateResult> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return readUniswapV3PoolState(network, address, base, quote);
}

export async function getUniswapV3PoolState(
  network: string,
  address: string,
  baseToken: string,
  quoteToken: string,
): Promise<PoolStateResult> {
  const normalizedNetwork = network.toLowerCase();
  if (!isEvmNetwork(normalizedNetwork)) return unsupported('network');
  if (
    ![address, baseToken, quoteToken].every((value) => EVM_ADDRESS.test(value))
  ) {
    return unsupported('contract');
  }

  return getUniswapV3PoolStateCached(
    normalizedNetwork,
    address.toLowerCase(),
    baseToken.toLowerCase(),
    quoteToken.toLowerCase(),
  );
}
