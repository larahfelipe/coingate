import { cacheLife } from 'next/cache';

import { type z } from 'zod';

import {
  type ChainTvl,
  type DefiOverview,
  type ProtocolTvl,
  type TimeSeriesPoint,
} from '@/types';

import { CACHE_LIFE } from '../cache';
import { pathSegment, requestJson, UpstreamError } from '../http';
import {
  type CachedProtocol,
  changeSince,
  DAY_SECONDS,
  toCachedProtocols,
  toChainTvls,
  toTvlHistory,
} from './mappers';
import { chainsSchema, protocolsSchema, tvlHistorySchema } from './schemas';

const BASE_URL = 'https://api.llama.fi';

const PROTOCOLS_MAX_BYTES = 32 * 1024 * 1024;

const request = <TSchema extends z.ZodType>(
  schema: TSchema,
  path: string,
  options?: { timeoutMs?: number; maxBytes?: number },
) =>
  requestJson(schema, {
    source: 'DefiLlama',
    baseUrl: BASE_URL,
    path,
    timeoutMs: options?.timeoutMs,
    maxBytes: options?.maxBytes,
  });

async function getTvlHistory(chain?: string): Promise<TimeSeriesPoint[]> {
  const path = chain
    ? `/v2/historicalChainTvl/${pathSegment(chain)}`
    : '/v2/historicalChainTvl';
  try {
    return toTvlHistory(await request(tvlHistorySchema, path));
  } catch (error) {
    // Some smaller chains listed in /v2/chains do not have a historical series.
    if (
      chain &&
      error instanceof UpstreamError &&
      (error.status === 400 || error.status === 404)
    ) {
      return [];
    }
    throw error;
  }
}

export async function getChains(): Promise<ChainTvl[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  return toChainTvls(await request(chainsSchema, '/v2/chains'));
}

export async function getDefiOverview(chain?: string): Promise<DefiOverview> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const [history, chains] = await Promise.all([
    getTvlHistory(chain),
    getChains(),
  ]);
  const chainStats = chain
    ? chains.find((item) => item.name.toLowerCase() === chain.toLowerCase())
    : undefined;

  return {
    totalTvl: history.at(-1)?.value ?? chainStats?.tvl ?? null,
    change1d: changeSince(history, DAY_SECONDS),
    change7d: changeSince(history, 7 * DAY_SECONDS),
    history,
    chains,
    fetchedAt: Date.now(),
  };
}

// Cache the stripped /protocols snapshot once so switching ?chain= filters
// never re-downloads DefiLlama's multi-megabyte protocols list.
async function getAllProtocols(): Promise<{
  protocols: CachedProtocol[];
  fetchedAt: number;
}> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const raw = await request(protocolsSchema, '/protocols', {
    timeoutMs: 30_000,
    maxBytes: PROTOCOLS_MAX_BYTES,
  });
  return {
    protocols: toCachedProtocols(raw),
    fetchedAt: Date.now(),
  };
}

export async function getProtocols(
  chain?: string,
  limit = 200,
): Promise<{ protocols: ProtocolTvl[]; fetchedAt: number }> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { protocols: all, fetchedAt } = await getAllProtocols();
  const chainKey = chain?.toLowerCase();

  return {
    protocols: all
      .flatMap(({ chainTvls, ...protocol }) => {
        const tvl = chainKey
          ? Object.hasOwn(chainTvls, chainKey)
            ? chainTvls[chainKey]
            : undefined
          : protocol.totalTvl;
        return tvl && tvl > 0 ? [{ ...protocol, tvl }] : [];
      })
      .sort((a, b) => b.tvl - a.tvl)
      .slice(0, limit),
    fetchedAt,
  };
}
