import { cacheLife } from 'next/cache';

import { z } from 'zod';

import {
  type Candle,
  type CoinPlatform,
  type DexNetwork,
  type Pool,
  type PoolPriceHistory,
  type PoolTrade,
  type SearchResults,
} from '@/types';

import { CACHE_LIFE } from '../cache';
import {
  nullIfNotFound,
  pathSegment,
  requestJson,
  withRateLimitStatus,
} from '../http';
import { createBoundedCache } from '../lru';
import { addressParam, slugParam } from '../schema';
import {
  buildPlatformNetworkMap,
  indexIncluded,
  normalizePoolAddress,
  PRICE_HISTORY_DAYS,
  toCandles,
  toPool,
  toPoolSearchResult,
  toPoolTrades,
  toPriceHistory,
} from './mappers';
import {
  networksSchema,
  ohlcvSchema,
  poolListSchema,
  poolSchema,
  tradesSchema,
} from './schemas';

const BASE_URL = 'https://api.geckoterminal.com/api/v2';
const GLOBAL_INCLUDE = 'base_token,quote_token,dex,network';
const NETWORK_INCLUDE = 'base_token,quote_token,dex';
const SEARCH_INCLUDE = 'dex,network';
const MAX_NETWORK_PAGES = 10;
const DAY_SECONDS = 86_400;
const MAX_COIN_NETWORKS = 3;

export const AVERAGE_VOLUME_DAYS = 7;
export const POOLS_PAGE_SIZE = 20;
export const MAX_POOL_PAGES = 10;

export const POOL_TIMEFRAMES = {
  '15m': { timeframe: 'minute', aggregate: 15 },
  '1h': { timeframe: 'hour', aggregate: 1 },
  '4h': { timeframe: 'hour', aggregate: 4 },
  '1d': { timeframe: 'day', aggregate: 1 },
} as const;

export type PoolTimeframe = keyof typeof POOL_TIMEFRAMES;

export const POOL_INTERVALS = Object.keys(POOL_TIMEFRAMES) as [
  PoolTimeframe,
  ...PoolTimeframe[],
];

const request = <TSchema extends z.ZodType>(
  schema: TSchema,
  path: string,
  query?: Record<string, string | number | undefined>,
) =>
  requestJson(schema, {
    source: 'GeckoTerminal',
    baseUrl: BASE_URL,
    path,
    query,
    headers: { accept: 'application/json;version=20230302' },
  });

const FALLBACK_NETWORK_NAMES: ReadonlyMap<string, string> = new Map([
  ['eth', 'Ethereum'],
  ['solana', 'Solana'],
  ['base', 'Base'],
  ['arbitrum', 'Arbitrum'],
  ['bsc', 'BNB Chain'],
  ['polygon_pos', 'Polygon'],
  ['optimism', 'OP Mainnet'],
  ['avax', 'Avalanche'],
]);

const searchPoolsCache = createBoundedCache<SearchResults['pools']>({
  maxEntries: 200,
  ttlMs: 5 * 60_000,
});

const missingPoolCache = createBoundedCache<true>({
  maxEntries: 500,
  ttlMs: 60_000,
});

const coinPoolTargetsSchema = z.array(
  z.object({ network: slugParam, address: addressParam }),
);

const networkNameMap = async () => {
  try {
    const networks = await getNetworks();
    return new Map(networks.map((network) => [network.id, network.name]));
  } catch {
    return new Map(FALLBACK_NETWORK_NAMES);
  }
};

export async function isKnownNetwork(id: string): Promise<boolean> {
  const normalized = id.trim().toLowerCase();
  try {
    const networks = await getNetworks();
    return networks.some((network) => network.id.toLowerCase() === normalized);
  } catch {
    return true;
  }
}

const requestPools = async (
  path: string,
  query: Record<string, string | number | undefined>,
  explicitNetwork?: string,
) => {
  const includesNetwork = query.include === GLOBAL_INCLUDE;
  const [payload, networkNames] = await Promise.all([
    request(poolListSchema, path, query),
    includesNetwork
      ? Promise.resolve(new Map<string, string>())
      : networkNameMap(),
  ]);
  const included = indexIncluded(payload.included);
  const fetchedAt = Date.now();
  return payload.data.map((resource) =>
    toPool(resource, included, networkNames, fetchedAt, explicitNetwork),
  );
};

export async function getNetworks(): Promise<DexNetwork[]> {
  'use cache';
  cacheLife(CACHE_LIFE.slow);

  const networks = new Map<string, DexNetwork>();

  for (let page = 1; page <= MAX_NETWORK_PAGES; page++) {
    const { data, links } = await request(networksSchema, '/networks', {
      page,
    });
    const sizeBefore = networks.size;

    for (const network of data) {
      networks.set(network.id, {
        id: network.id,
        name: network.attributes.name,
        coingeckoPlatformId: network.attributes.coingecko_asset_platform_id,
      });
    }

    if (!links?.next || networks.size === sizeBefore) break;
  }

  return [...networks.values()].sort((a, b) => a.name.localeCompare(b.name));
}

async function getTrendingPoolsCached(network?: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return network
    ? requestPools(
        `/networks/${pathSegment(network)}/trending_pools`,
        { include: NETWORK_INCLUDE },
        network,
      )
    : requestPools('/networks/trending_pools', { include: GLOBAL_INCLUDE });
}

export const getTrendingPools = (network?: string) =>
  getTrendingPoolsCached(network?.toLowerCase());

async function getNewPoolsCached(network?: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return network
    ? requestPools(
        `/networks/${pathSegment(network)}/new_pools`,
        { include: NETWORK_INCLUDE },
        network,
      )
    : requestPools('/networks/new_pools', { include: GLOBAL_INCLUDE });
}

export const getNewPools = (network?: string) =>
  getNewPoolsCached(network?.toLowerCase());

async function getTopPoolsCached(network: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return requestPools(
    `/networks/${pathSegment(network)}/pools`,
    { include: NETWORK_INCLUDE, sort: 'h24_tx_count_desc' },
    network,
  );
}

export const getTopPools = (network: string) =>
  getTopPoolsCached(network.toLowerCase());

async function getPoolsByVolumeCached(
  network: string,
  page: number,
): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  return requestPools(
    `/networks/${pathSegment(network)}/pools`,
    { include: NETWORK_INCLUDE, sort: 'h24_volume_usd_desc', page },
    network,
  );
}

export const getPoolsByVolume = (network: string, page = 1) =>
  getPoolsByVolumeCached(network.toLowerCase(), page);

async function getPoolCached(
  network: string,
  address: string,
): Promise<Pool | null> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  const [payload, networkNames] = await Promise.all([
    nullIfNotFound(
      request(
        poolSchema,
        `/networks/${pathSegment(network)}/pools/${pathSegment(address)}`,
        { include: NETWORK_INCLUDE },
      ),
    ),
    networkNameMap(),
  ]);
  if (!payload) return null;
  return toPool(
    payload.data,
    indexIncluded(payload.included),
    networkNames,
    Date.now(),
    network,
  );
}

export async function getPool(
  network: string,
  rawAddress: string,
): Promise<Pool | null> {
  const normalizedNetwork = network.toLowerCase();
  const normalizedAddress = normalizePoolAddress(rawAddress);
  const key = `${normalizedNetwork}:${normalizedAddress}`;
  if (missingPoolCache.get(key)) return null;
  if (!(await isKnownNetwork(normalizedNetwork))) return null;

  const pool = await withRateLimitStatus(
    'GeckoTerminal',
    getPoolCached(normalizedNetwork, normalizedAddress),
  );
  if (!pool) missingPoolCache.set(key, true);
  return pool;
}

async function getPoolCandlesCached(
  network: string,
  address: string,
  interval: PoolTimeframe,
): Promise<{ candles: Candle[]; fetchedAt: number }> {
  'use cache';
  cacheLife(interval === '1d' ? CACHE_LIFE.frequent : CACHE_LIFE.live);

  const { timeframe, aggregate } = POOL_TIMEFRAMES[interval];
  const { data } = await request(
    ohlcvSchema,
    `/networks/${pathSegment(network)}/pools/${pathSegment(address)}/ohlcv/${timeframe}`,
    { aggregate, limit: 500, currency: 'usd' },
  );

  return {
    candles: toCandles(data.attributes.ohlcv_list),
    fetchedAt: Date.now(),
  };
}

export const getPoolCandlesSnapshot = (
  network: string,
  rawAddress: string,
  interval: PoolTimeframe,
) =>
  withRateLimitStatus(
    'GeckoTerminal',
    getPoolCandlesCached(
      network.toLowerCase(),
      normalizePoolAddress(rawAddress),
      interval,
    ),
  );

export const getPoolCandles = async (
  network: string,
  rawAddress: string,
  interval: PoolTimeframe,
): Promise<Candle[]> =>
  (await getPoolCandlesSnapshot(network, rawAddress, interval)).candles;

async function getPoolPriceHistoryCached(
  network: string,
  address: string,
): Promise<PoolPriceHistory> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { data } = await request(
    ohlcvSchema,
    `/networks/${pathSegment(network)}/pools/${pathSegment(address)}/ohlcv/hour`,
    { aggregate: 1, limit: PRICE_HISTORY_DAYS * 24, currency: 'token' },
  );

  return toPriceHistory(data.attributes.ohlcv_list);
}

export const getPoolPriceHistory = (network: string, rawAddress: string) =>
  getPoolPriceHistoryCached(
    network.toLowerCase(),
    normalizePoolAddress(rawAddress),
  );

async function getPoolAverageDailyVolumeCached(
  network: string,
  address: string,
  createdAt: string | null,
): Promise<number | null> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const today = Math.floor(Date.now() / 1_000 / DAY_SECONDS) * DAY_SECONDS;
  const start = today - AVERAGE_VOLUME_DAYS * DAY_SECONDS;
  const created = createdAt ? Date.parse(createdAt) / 1_000 : Number.NaN;

  if (Number.isFinite(created) && created > start) return null;

  const { candles } = await getPoolCandlesCached(network, address, '1d');
  const earliest = candles[0]?.time;

  if (earliest === undefined) return null;
  if (!Number.isFinite(created) && earliest > start) return null;

  const total = candles
    .filter(({ time }) => time >= start && time < today)
    .reduce((sum, { volume }) => sum + volume, 0);

  return total / AVERAGE_VOLUME_DAYS;
}

export const getPoolAverageDailyVolume = (
  network: string,
  rawAddress: string,
  createdAt: string | null,
) =>
  getPoolAverageDailyVolumeCached(
    network.toLowerCase(),
    normalizePoolAddress(rawAddress),
    createdAt,
  );

async function getPoolTradesCached(
  network: string,
  address: string,
): Promise<{ trades: PoolTrade[]; fetchedAt: number }> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  const { data } = await request(
    tradesSchema,
    `/networks/${pathSegment(network)}/pools/${pathSegment(address)}/trades`,
  );

  return { trades: toPoolTrades(data), fetchedAt: Date.now() };
}

export const getPoolTradesSnapshot = (network: string, rawAddress: string) =>
  withRateLimitStatus(
    'GeckoTerminal',
    getPoolTradesCached(
      network.toLowerCase(),
      normalizePoolAddress(rawAddress),
    ),
  );

export const getPoolTrades = async (
  network: string,
  rawAddress: string,
): Promise<PoolTrade[]> =>
  (await getPoolTradesSnapshot(network, rawAddress)).trades;

export const searchPools = (query: string) => {
  const normalized = query.trim().toLowerCase();
  return searchPoolsCache.getOrLoad(normalized, async () => {
    const payload = await request(poolListSchema, '/search/pools', {
      query: normalized,
      include: SEARCH_INCLUDE,
    });
    const included = indexIncluded(payload.included);

    return payload.data
      .slice(0, 6)
      .map((resource) => toPoolSearchResult(resource, included));
  });
};

async function getCoinPoolsCached(targetsJson: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const parsed = coinPoolTargetsSchema.safeParse(JSON.parse(targetsJson));
  if (!parsed.success || !parsed.data.length) return [];

  const targets = parsed.data.slice(0, MAX_COIN_NETWORKS);
  const results = await Promise.allSettled(
    targets.map(({ network, address }) =>
      requestPools(
        `/networks/${pathSegment(network)}/tokens/${pathSegment(address)}/pools`,
        { include: NETWORK_INCLUDE },
        network,
      ),
    ),
  );

  const pools = results.flatMap((result) =>
    result.status === 'fulfilled' ? result.value : [],
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (!pools.length && failure) throw failure.reason;

  return pools
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))
    .slice(0, 12);
}

export async function getCoinPools(platforms: CoinPlatform[]): Promise<Pool[]> {
  if (!platforms.length) return [];

  const networks = await getNetworks();
  const networkByPlatform = buildPlatformNetworkMap(networks);

  const seen = new Set<string>();
  const targets: { network: string; address: string }[] = [];

  for (const platform of platforms) {
    const rawNetwork = networkByPlatform.get(platform.platformId);
    const parsedNetwork = slugParam.safeParse(rawNetwork);
    const parsedAddress = addressParam.safeParse(platform.address.trim());
    if (!parsedNetwork.success || !parsedAddress.success) continue;

    const network = parsedNetwork.data.toLowerCase();
    const address = normalizePoolAddress(parsedAddress.data);
    const dedupeKey = `${network}\0${address}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    targets.push({ network, address });
    if (targets.length >= MAX_COIN_NETWORKS) break;
  }

  if (!targets.length) return [];
  return getCoinPoolsCached(JSON.stringify(targets));
}
