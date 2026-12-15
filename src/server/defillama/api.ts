import { cacheLife } from 'next/cache';

import { type z } from 'zod';

import {
  type ChainTvl,
  type DefiOverview,
  type ProtocolTvl,
  type TimeSeriesPoint,
} from '@/types';

import { CACHE_LIFE } from '../cache';
import { pathSegment, requestJson } from '../http';
import { safeUrl } from '../schema';
import { chainsSchema, protocolsSchema, tvlHistorySchema } from './schemas';

const BASE_URL = 'https://api.llama.fi';
const DAY = 86_400;
const EXCLUDED_CATEGORIES = new Set(['CEX']);

const request = <TSchema extends z.ZodType>(
  schema: TSchema,
  path: string,
  timeoutMs?: number,
) =>
  requestJson(schema, {
    source: 'DefiLlama',
    baseUrl: BASE_URL,
    path,
    timeoutMs,
  });

const toHistory = (
  points: z.output<typeof tvlHistorySchema>,
): TimeSeriesPoint[] => {
  const byTime = new Map<number, number>();
  for (const { date, tvl } of points) {
    if (tvl !== null && Number.isFinite(date)) {
      byTime.set(date, tvl);
    }
  }
  return [...byTime.entries()]
    .map(([time, value]) => ({ time, value }))
    .sort((a, b) => a.time - b.time);
};

const changeSince = (history: TimeSeriesPoint[], seconds: number) => {
  const latest = history.at(-1);
  if (!latest) return null;

  const target = latest.time - seconds;
  const reference = history.findLast((point) => point.time <= target);
  if (!reference?.value || target - reference.time > DAY) return null;

  return ((latest.value - reference.value) / reference.value) * 100;
};

async function getTvlHistory(chain?: string): Promise<TimeSeriesPoint[]> {
  const path = chain
    ? `/v2/historicalChainTvl/${pathSegment(chain)}`
    : '/v2/historicalChainTvl';
  return toHistory(await request(tvlHistorySchema, path));
}

export async function getChains(): Promise<ChainTvl[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const chains = (await request(chainsSchema, '/v2/chains')).flatMap((chain) =>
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
}

export async function getDefiOverview(chain?: string): Promise<DefiOverview> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const [history, chains] = await Promise.all([
    getTvlHistory(chain),
    getChains(),
  ]);

  return {
    totalTvl: history.at(-1)?.value ?? null,
    change1d: changeSince(history, DAY),
    change7d: changeSince(history, 7 * DAY),
    history,
    chains,
    fetchedAt: Date.now(),
  };
}

type CachedProtocol = Omit<ProtocolTvl, 'tvl'> & {
  chainTvls: Record<string, number>;
};

const extractChainTvls = (
  raw: Record<string, unknown> | null | undefined,
): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const [name, value] of Object.entries(raw ?? {})) {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      out[name.toLowerCase()] = value;
    }
  }
  return out;
};

// Cache the stripped /protocols snapshot once so switching ?chain= filters
// never re-downloads DefiLlama's multi-megabyte protocols list.
async function getAllProtocols(): Promise<CachedProtocol[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const protocols = await request(protocolsSchema, '/protocols', 30_000);

  return protocols.flatMap((protocol) => {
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
        logo: safeUrl(protocol.logo),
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
}

export async function getProtocols(
  chain?: string,
  limit = 200,
): Promise<ProtocolTvl[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const all = await getAllProtocols();
  const chainKey = chain?.toLowerCase();

  return all
    .flatMap(({ chainTvls, ...protocol }) => {
      const tvl = chainKey ? chainTvls[chainKey] : protocol.totalTvl;
      return tvl && tvl > 0 ? [{ ...protocol, tvl }] : [];
    })
    .sort((a, b) => b.tvl - a.tvl)
    .slice(0, limit);
}
