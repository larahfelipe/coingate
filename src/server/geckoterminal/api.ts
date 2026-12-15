import { cacheLife } from 'next/cache';

import { type z } from 'zod';

import {
  type Candle,
  type CoinPlatform,
  type DexNetwork,
  type Pool,
  type PoolPriceHistory,
  type PoolToken,
  type PoolTrade,
  type SearchResults,
} from '@/types';

import { CACHE_LIFE } from '../cache';
import { pathSegment, requestJson, UpstreamError } from '../http';
import { safeUrl } from '../schema';
import { feeFromPoolName } from './pool-fee';
import {
  type IncludedResource,
  networksSchema,
  ohlcvSchema,
  poolListSchema,
  type poolResourceSchema,
  poolSchema,
  tradesSchema,
} from './schemas';

const BASE_URL = 'https://api.geckoterminal.com/api/v2';
const GLOBAL_INCLUDE = 'base_token,quote_token,dex,network';
const NETWORK_INCLUDE = 'base_token,quote_token,dex';
const SEARCH_INCLUDE = 'dex,network';
const MAX_NETWORK_PAGES = 10;
const DAY_SECONDS = 86_400;
const PRICE_HISTORY_DAYS = 30;
const EVM_ADDRESS_PATTERN = /^0x[\da-f]{40}$/i;

const normalizePoolAddress = (address: string) =>
  EVM_ADDRESS_PATTERN.test(address) ? address.toLowerCase() : address;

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

const stripPrefix = (id: string, suffix: string) =>
  id.endsWith(`_${suffix}`) ? id.slice(0, -(suffix.length + 1)) : null;

const stripNetwork = (id: string, network: string) =>
  id.startsWith(`${network}_`) ? id.slice(network.length + 1) : id;

type PoolResource = z.output<typeof poolResourceSchema>;

const includedToken = (
  included: Map<string, IncludedResource>,
  id: string | null,
) => {
  const resource = id ? included.get(`token:${id}`) : undefined;
  return resource?.type === 'token' ? resource : undefined;
};

const toPool = (
  resource: PoolResource,
  included: Map<string, IncludedResource>,
  networkNames: Map<string, string>,
  fetchedAt: number,
): Pool => {
  const { attributes, relationships } = resource;
  const networkId =
    relationships.network ??
    stripPrefix(resource.id, attributes.address) ??
    resource.id.split('_')[0] ??
    resource.id;
  const [baseSymbol = '', quoteSymbol = ''] = attributes.name
    .split(' / ')
    .map((part) => part.split(' ')[0] ?? '');

  const token = (id: string | null, fallbackSymbol: string): PoolToken => {
    const resource = includedToken(included, id);
    if (resource) {
      return {
        address: resource.attributes.address,
        name: resource.attributes.name,
        symbol: resource.attributes.symbol,
        image: safeUrl(resource.attributes.image_url),
        coingeckoId: resource.attributes.coingecko_coin_id,
      };
    }
    return {
      address: id ? stripNetwork(id, networkId) : '',
      name: fallbackSymbol,
      symbol: fallbackSymbol,
      image: null,
      coingeckoId: null,
    };
  };

  const dex = relationships.dex
    ? included.get(`dex:${relationships.dex}`)
    : undefined;
  const network = included.get(`network:${networkId}`);
  const emptyTransactions = {
    buys: null,
    sells: null,
    total: null,
    buyers: null,
    sellers: null,
  };

  return {
    id: resource.id,
    address: attributes.address,
    name: attributes.name,
    network: {
      id: networkId,
      name:
        network?.type === 'network'
          ? network.attributes.name
          : (networkNames.get(networkId) ?? networkId),
    },
    dex: {
      id: relationships.dex ?? '',
      name:
        dex?.type === 'dex' ? dex.attributes.name : (relationships.dex ?? ''),
    },
    baseToken: token(relationships.base_token, baseSymbol),
    quoteToken: token(relationships.quote_token, quoteSymbol),
    priceUsd: attributes.base_token_price_usd,
    priceInQuote: attributes.base_token_price_quote_token,
    quotePriceUsd: attributes.quote_token_price_usd,
    feePercentage: attributes.pool_fee_percentage,
    priceChange: attributes.price_change_percentage,
    volumeUsd: attributes.volume_usd,
    transactions: {
      h1: attributes.transactions?.h1 ?? emptyTransactions,
      h24: attributes.transactions?.h24 ?? emptyTransactions,
    },
    liquidityUsd: attributes.reserve_in_usd,
    fdvUsd: attributes.fdv_usd,
    marketCapUsd: attributes.market_cap_usd,
    createdAt: attributes.pool_created_at,
    fetchedAt,
  };
};

const indexIncluded = (items: IncludedResource[]) =>
  new Map(items.map((item) => [`${item.type}:${item.id}`, item]));

const networkNameMap = async () => {
  try {
    const networks = await getNetworks();
    return new Map(networks.map((network) => [network.id, network.name]));
  } catch {
    return new Map<string, string>();
  }
};

const requestPools = async (
  path: string,
  query: Record<string, string | number | undefined>,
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
  return payload.data.map((resource) => {
    const pool = toPool(resource, included, networkNames, fetchedAt);
    if (pool.feePercentage !== null) return pool;

    const { base_token: base, quote_token: quote } = resource.relationships;
    return {
      ...pool,
      feePercentage: feeFromPoolName(
        resource.attributes.name,
        includedToken(included, base)?.attributes.symbol,
        includedToken(included, quote)?.attributes.symbol,
      ),
    };
  });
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

export async function getTrendingPools(network?: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return network
    ? requestPools(`/networks/${pathSegment(network)}/trending_pools`, {
        include: NETWORK_INCLUDE,
      })
    : requestPools('/networks/trending_pools', { include: GLOBAL_INCLUDE });
}

export async function getNewPools(network?: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return network
    ? requestPools(`/networks/${pathSegment(network)}/new_pools`, {
        include: NETWORK_INCLUDE,
      })
    : requestPools('/networks/new_pools', { include: GLOBAL_INCLUDE });
}

export async function getTopPools(network: string): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return requestPools(`/networks/${pathSegment(network)}/pools`, {
    include: NETWORK_INCLUDE,
    sort: 'h24_tx_count_desc',
  });
}

export async function getPoolsByVolume(
  network: string,
  page = 1,
): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  return requestPools(`/networks/${pathSegment(network)}/pools`, {
    include: NETWORK_INCLUDE,
    sort: 'h24_volume_usd_desc',
    page,
  });
}

export async function getPool(
  network: string,
  rawAddress: string,
): Promise<Pool | null> {
  const address = normalizePoolAddress(rawAddress);
  return getPoolCached(network, address);
}

async function getPoolCached(
  network: string,
  address: string,
): Promise<Pool | null> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  try {
    const [payload, networkNames] = await Promise.all([
      request(
        poolSchema,
        `/networks/${pathSegment(network)}/pools/${pathSegment(address)}`,
        { include: NETWORK_INCLUDE },
      ),
      networkNameMap(),
    ]);
    return toPool(
      payload.data,
      indexIncluded(payload.included),
      networkNames,
      Date.now(),
    );
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return null;
    throw error;
  }
}

export async function getPoolCandles(
  network: string,
  rawAddress: string,
  interval: PoolTimeframe,
): Promise<Candle[]> {
  return getPoolCandlesCached(
    network,
    normalizePoolAddress(rawAddress),
    interval,
  );
}

async function getPoolCandlesCached(
  network: string,
  address: string,
  interval: PoolTimeframe,
): Promise<Candle[]> {
  'use cache';
  cacheLife(interval === '1d' ? CACHE_LIFE.frequent : CACHE_LIFE.live);

  const { timeframe, aggregate } = POOL_TIMEFRAMES[interval];
  const { data } = await request(
    ohlcvSchema,
    `/networks/${pathSegment(network)}/pools/${pathSegment(address)}/ohlcv/${timeframe}`,
    { aggregate, limit: 500, currency: 'usd' },
  );

  const candles = new Map<number, Candle>(
    data.attributes.ohlcv_list.map(([time, open, high, low, close, volume]) => [
      time,
      { time, open, high, low, close, volume },
    ]),
  );

  return [...candles.values()].sort((a, b) => a.time - b.time);
}

export async function getPoolPriceHistory(
  network: string,
  rawAddress: string,
): Promise<PoolPriceHistory> {
  return getPoolPriceHistoryCached(network, normalizePoolAddress(rawAddress));
}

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

  const to = Date.now() / 1_000;
  const from = to - PRICE_HISTORY_DAYS * DAY_SECONDS;
  const closes = [
    ...new Map<number, number>(
      data.attributes.ohlcv_list.map(([time, , , , close]) => [time, close]),
    ),
  ]
    .filter(([, value]) => value > 0)
    .map(([time, value]) => ({ time, value }))
    .sort((a, b) => a.time - b.time);
  const start = closes.findIndex(({ time }) => time >= from);

  return {
    points: start === -1 ? [] : closes.slice(start),
    opening: (start === -1 ? closes.at(-1) : closes[start - 1])?.value ?? null,
    from,
    to,
  };
}

export async function getPoolAverageDailyVolume(
  network: string,
  rawAddress: string,
  createdAt: string | null,
): Promise<number | null> {
  return getPoolAverageDailyVolumeCached(
    network,
    normalizePoolAddress(rawAddress),
    createdAt,
  );
}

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

  const candles = await getPoolCandlesCached(network, address, '1d');
  const earliest = candles[0]?.time;

  if (earliest === undefined) return null;
  if (!Number.isFinite(created) && earliest > start) return null;

  const total = candles
    .filter(({ time }) => time >= start && time < today)
    .reduce((sum, { volume }) => sum + volume, 0);

  return total / AVERAGE_VOLUME_DAYS;
}

export async function getPoolTrades(
  network: string,
  rawAddress: string,
): Promise<PoolTrade[]> {
  return getPoolTradesCached(network, normalizePoolAddress(rawAddress));
}

async function getPoolTradesCached(
  network: string,
  address: string,
): Promise<PoolTrade[]> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  const { data } = await request(
    tradesSchema,
    `/networks/${pathSegment(network)}/pools/${pathSegment(address)}/trades`,
  );

  return data.slice(0, 50).map(({ id, attributes }) => {
    const isBuy = attributes.kind === 'buy';
    return {
      id,
      kind: attributes.kind,
      timestamp: attributes.block_timestamp,
      txHash: attributes.tx_hash,
      maker: attributes.tx_from_address,
      baseAmount: isBuy
        ? attributes.to_token_amount
        : attributes.from_token_amount,
      priceUsd: isBuy
        ? attributes.price_to_in_usd
        : attributes.price_from_in_usd,
      volumeUsd: attributes.volume_in_usd,
    };
  });
}

export async function searchPools(
  query: string,
): Promise<SearchResults['pools']> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const payload = await request(poolListSchema, '/search/pools', {
    query,
    include: SEARCH_INCLUDE,
  });
  const included = indexIncluded(payload.included);

  return payload.data.slice(0, 6).map((resource) => {
    const { attributes, relationships } = resource;
    const networkId =
      relationships.network ??
      stripPrefix(resource.id, attributes.address) ??
      resource.id.split('_')[0] ??
      resource.id;
    const dex = relationships.dex
      ? included.get(`dex:${relationships.dex}`)
      : undefined;
    const network = included.get(`network:${networkId}`);

    return {
      id: resource.id,
      network: networkId,
      networkName:
        network?.type === 'network' ? network.attributes.name : networkId,
      address: attributes.address,
      name: attributes.name,
      dexName:
        dex?.type === 'dex' ? dex.attributes.name : (relationships.dex ?? ''),
      liquidityUsd: attributes.reserve_in_usd,
    };
  });
}

const MAX_COIN_NETWORKS = 3;

export async function getCoinPools(platforms: CoinPlatform[]): Promise<Pool[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  if (!platforms.length) return [];

  const networks = await getNetworks();
  const networkByPlatform = new Map(
    networks.flatMap((network) =>
      network.coingeckoPlatformId
        ? [[network.coingeckoPlatformId, network.id] as const]
        : [],
    ),
  );

  const targets = platforms
    .flatMap((platform) => {
      const network = networkByPlatform.get(platform.platformId);
      return network ? [{ network, address: platform.address }] : [];
    })
    .slice(0, MAX_COIN_NETWORKS);

  const results = await Promise.allSettled(
    targets.map(({ network, address }) =>
      requestPools(
        `/networks/${pathSegment(network)}/tokens/${pathSegment(address)}/pools`,
        { include: NETWORK_INCLUDE },
      ),
    ),
  );

  const fulfilled = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (!fulfilled.length && failure) throw failure.reason;

  return fulfilled
    .flat()
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))
    .slice(0, 12);
}
