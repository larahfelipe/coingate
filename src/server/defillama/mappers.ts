import { type z } from 'zod';

import { type ChainTvl, type ProtocolTvl, type TimeSeriesPoint } from '@/types';

import { safeHttpsUrl } from '../schema';
import { toTimeSeries } from '../series';
import {
  type chainsSchema,
  type protocolsSchema,
  type tvlHistorySchema,
} from './schemas';

export const DAY_SECONDS = 86_400;

const EXCLUDED_CATEGORIES = new Set(['CEX']);
const NON_CHAIN_TVL_KEYS = new Set([
  'staking',
  'pool2',
  'borrowed',
  'vesting',
  'treasury',
  'offers',
  'doublecounted',
  'liquidstaking',
  'dcandlsoverlap',
]);

export type CachedProtocol = Omit<ProtocolTvl, 'tvl'> & {
  chainTvls: Record<string, number>;
};

export const toTvlHistory = (
  points: z.output<typeof tvlHistorySchema>,
): TimeSeriesPoint[] =>
  toTimeSeries(points.map(({ date, tvl }) => [date, tvl] as const));

export const changeSince = (history: TimeSeriesPoint[], seconds: number) => {
  const latest = history.at(-1);
  if (!latest) return null;

  const target = latest.time - seconds;
  const reference = history.findLast((point) => point.time <= target);
  if (
    !reference ||
    reference.value <= 0 ||
    target - reference.time > DAY_SECONDS
  ) {
    return null;
  }

  return ((latest.value - reference.value) / reference.value) * 100;
};

export const toChainTvls = (raw: z.output<typeof chainsSchema>): ChainTvl[] => {
  const chains = raw.flatMap((chain) =>
    chain.tvl && chain.tvl > 0 ? [{ ...chain, tvl: chain.tvl }] : [],
  );
  const total = chains.reduce((sum, chain) => sum + chain.tvl, 0);

  return chains
    .map((chain) => ({
      name: chain.name,
      tvl: chain.tvl,
      tokenSymbol: chain.tokenSymbol,
      share: total ? (chain.tvl / total) * 100 : 0,
    }))
    .sort((a, b) => b.tvl - a.tvl);
};

// DefiLlama embeds breakdown keys ("ethereum-staking", "borrowed", etc.) inside
// chainTvls alongside canonical chains. Strip them so the cached snapshot stays
// compact and only reflects canonical chain TVL.
export const extractChainTvls = (
  raw: Record<string, unknown> | null | undefined,
): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [name, value] of Object.entries(raw ?? {})) {
    const key = name.toLowerCase();
    if (key.includes('-') || NON_CHAIN_TVL_KEYS.has(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      out[key] = value;
    }
  }
  return out;
};

export const toCachedProtocols = (
  protocols: z.output<typeof protocolsSchema>,
): CachedProtocol[] =>
  protocols.flatMap((protocol) => {
    const totalTvl = protocol.tvl;
    if (
      !totalTvl ||
      totalTvl <= 0 ||
      EXCLUDED_CATEGORIES.has(protocol.category ?? '')
    ) {
      return [];
    }

    return [
      {
        id: protocol.id,
        name: protocol.name,
        slug: protocol.slug,
        logo: safeHttpsUrl(protocol.logo),
        category: protocol.category,
        chains: protocol.chains ?? [],
        totalTvl,
        change1d: protocol.change_1d,
        change7d: protocol.change_7d,
        marketCap: protocol.mcap,
        chainTvls: extractChainTvls(protocol.chainTvls),
      },
    ];
  });
