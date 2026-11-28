import { cacheLife } from 'next/cache';

import { type PoolStateResult, type PoolStateUnsupportedReason } from '@/types';

import { CACHE_LIFE } from '../cache';
import { EVM_ADDRESS, EVM_NETWORKS, isEvmNetwork } from './networks';
import { ethCall, toAddress, toInt, toUint } from './rpc';

const SELECTORS = {
  factory: '0xc45a0155',
  token0: '0x0dfe1681',
  token1: '0xd21220a7',
  fee: '0xddca3f43',
  tickSpacing: '0xd0c93a7c',
  slot0: '0x3850c7bd',
  liquidity: '0x1a686502',
  decimals: '0x313ce567',
} as const;

const Q96 = 2 ** 96;
const SLOT0_WORDS = 7;
const MAX_DECIMALS = 36;

export const UNISWAP_V3_NETWORK_NAMES = Object.values(EVM_NETWORKS).map(
  (network) => network.name,
);

const unsupported = (reason: PoolStateUnsupportedReason): PoolStateResult => ({
  status: 'unsupported',
  reason,
});

const protocolShare = (denominator: number) =>
  denominator === 0 ? 0 : 1 / denominator;

export async function getUniswapV3PoolState(
  network: string,
  address: string,
  baseToken: string,
  quoteToken: string,
): Promise<PoolStateResult> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  if (!isEvmNetwork(network)) return unsupported('network');
  if (
    ![address, baseToken, quoteToken].every((value) => EVM_ADDRESS.test(value))
  )
    return unsupported('contract');

  const chain = EVM_NETWORKS[network];
  const call = (to: string, selector: string) =>
    ethCall(chain.rpcUrl, to, selector);

  const [factory] = (await call(address, SELECTORS.factory)) ?? [];
  if (!factory || toAddress(factory) !== chain.uniswapV3Factory.toLowerCase())
    return unsupported('contract');

  const [
    token0,
    token1,
    fee,
    tickSpacing,
    slot0,
    liquidity,
    baseDec,
    quoteDec,
  ] = await Promise.all([
    call(address, SELECTORS.token0),
    call(address, SELECTORS.token1),
    call(address, SELECTORS.fee),
    call(address, SELECTORS.tickSpacing),
    call(address, SELECTORS.slot0),
    call(address, SELECTORS.liquidity),
    call(baseToken, SELECTORS.decimals),
    call(quoteToken, SELECTORS.decimals),
  ]);

  const word = (words: string[] | null) => words?.[0];
  const [t0, t1, feeWord, spacingWord, liquidityWord, baseWord, quoteWord] = [
    token0,
    token1,
    fee,
    tickSpacing,
    liquidity,
    baseDec,
    quoteDec,
  ].map(word);

  if (
    !t0 ||
    !t1 ||
    !feeWord ||
    !spacingWord ||
    !liquidityWord ||
    !baseWord ||
    !quoteWord ||
    !slot0 ||
    slot0.length < SLOT0_WORDS
  )
    return unsupported('contract');

  const base = baseToken.toLowerCase();
  const quote = quoteToken.toLowerCase();
  const baseIsToken0 = toAddress(t0) === base && toAddress(t1) === quote;
  if (!baseIsToken0 && !(toAddress(t0) === quote && toAddress(t1) === base))
    return unsupported('contract');

  const sqrtPriceX96 = toUint(slot0[0]!);
  if (sqrtPriceX96 === BigInt(0)) return unsupported('uninitialized');

  const baseDecimals = Number(toUint(baseWord));
  const quoteDecimals = Number(toUint(quoteWord));
  const spacing = Number(toInt(spacingWord));
  if (
    baseDecimals > MAX_DECIMALS ||
    quoteDecimals > MAX_DECIMALS ||
    spacing <= 0
  )
    return unsupported('contract');

  const feeProtocol = Number(toUint(slot0[5]!) & BigInt(0xff));
  const share0 = protocolShare(feeProtocol % 16);
  const share1 = protocolShare(feeProtocol >> 4);
  const sqrtPrice = Number(sqrtPriceX96) / Q96;

  return {
    status: 'supported',
    protocol: 'Uniswap V3',
    chainName: chain.name,
    contractUrl: `${chain.explorer}/address/${address}#readContract`,
    baseIsToken0,
    baseDecimals,
    quoteDecimals,
    feeRate: Number(toUint(feeWord)) / 1_000_000,
    protocolFeeShare: baseIsToken0
      ? { base: share0, quote: share1 }
      : { base: share1, quote: share0 },
    tickSpacing: spacing,
    tick: Number(toInt(slot0[1]!)),
    sqrtPrice: baseIsToken0 ? sqrtPrice : 1 / sqrtPrice,
    liquidity: Number(toUint(liquidityWord)),
    fetchedAt: Date.now(),
  };
}
