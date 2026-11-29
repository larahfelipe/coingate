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
): TimeSeriesPoint[] =>
  points
    .flatMap(({ date, tvl }) =>
      tvl === null || !Number.isFinite(date)
        ? []
        : [{ time: date, value: tvl }],
    )
    .sort((a, b) => a.time - b.time);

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
      geckoId: chain.gecko_id,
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

const chainTvl = (
  chainTvls: Record<string, unknown> | null | undefined,
  chain: string,
) => {
  const key = chain.toLowerCase();
  const value = Object.entries(chainTvls ?? {}).find(
    ([name]) => name.toLowerCase() === key,
  )?.[1];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
};

export async function getProtocols(
  chain?: string,
  limit = 200,
): Promise<ProtocolTvl[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const protocols = await request(protocolsSchema, '/protocols', 30_000);

  return protocols
    .flatMap((protocol) => {
      const totalTvl = protocol.tvl;
      const tvl = chain ? chainTvl(protocol.chainTvls, chain) : totalTvl;
      if (
        !tvl ||
        tvl <= 0 ||
        !totalTvl ||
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
          tvl,
          totalTvl,
          change1d: protocol.change_1d,
          change7d: protocol.change_7d,
          marketCap: protocol.mcap,
          url: safeUrl(protocol.url),
        },
      ];
    })
    .sort((a, b) => b.tvl - a.tvl)
    .slice(0, limit);
}
