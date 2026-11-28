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
  getPool: '0x1698ee82',
} as const;

const Q96 = 2 ** 96;
const SLOT0_WORDS = 7;
const MAX_DECIMALS = 36;
const MAX_FEE = 2 ** 24;

export const UNISWAP_V3_NETWORK_NAMES = Object.values(EVM_NETWORKS).map(
  (network) => network.name,
);

const unsupported = (reason: PoolStateUnsupportedReason): PoolStateResult => ({
  status: 'unsupported',
  reason,
});

const protocolShare = (denominator: number) =>
  denominator === 0 ? 0 : 1 / denominator;

const encodeWord = (value: bigint | string) =>
  (typeof value === 'string' ? value.slice(2) : value.toString(16)).padStart(
    64,
    '0',
  );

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
  const factoryAddress = chain.uniswapV3Factory.toLowerCase();
  const call = (to: string, data: string) => ethCall(chain.rpcUrl, to, data);
  const word = (words: string[] | null) => words?.[0];

  const [factoryWord, t0, t1, feeWord] = (
    await Promise.all([
      call(address, SELECTORS.factory),
      call(address, SELECTORS.token0),
      call(address, SELECTORS.token1),
      call(address, SELECTORS.fee),
    ])
  ).map(word);

  if (
    !factoryWord ||
    !t0 ||
    !t1 ||
    !feeWord ||
    toAddress(factoryWord) !== factoryAddress
  )
    return unsupported('contract');

  const token0 = toAddress(t0);
  const token1 = toAddress(t1);
  const base = baseToken.toLowerCase();
  const quote = quoteToken.toLowerCase();
  const baseIsToken0 = token0 === base && token1 === quote;
  if (!baseIsToken0 && !(token0 === quote && token1 === base))
    return unsupported('contract');

  const feeUnits = toUint(feeWord);
  if (feeUnits >= BigInt(MAX_FEE)) return unsupported('contract');

  const [registered, tickSpacing, slot0, liquidity, baseDec, quoteDec] =
    await Promise.all([
      call(
        factoryAddress,
        `${SELECTORS.getPool}${encodeWord(token0)}${encodeWord(token1)}${encodeWord(feeUnits)}`,
      ),
      call(address, SELECTORS.tickSpacing),
      call(address, SELECTORS.slot0),
      call(address, SELECTORS.liquidity),
      call(baseToken, SELECTORS.decimals),
      call(quoteToken, SELECTORS.decimals),
    ]);

  const [registeredWord, spacingWord, liquidityWord, baseWord, quoteWord] = [
    registered,
    tickSpacing,
    liquidity,
    baseDec,
    quoteDec,
  ].map(word);

  if (
    !registeredWord ||
    toAddress(registeredWord) !== address.toLowerCase() ||
    !spacingWord ||
    !liquidityWord ||
    !baseWord ||
    !quoteWord ||
    !slot0 ||
    slot0.length < SLOT0_WORDS
  )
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
    feeRate: Number(feeUnits) / 1_000_000,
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
