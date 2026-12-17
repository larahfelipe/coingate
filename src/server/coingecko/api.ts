import { cacheLife } from 'next/cache';

import { type z } from 'zod';

import {
  type Category,
  type CoinChart,
  type CoinDetail,
  type Exchange,
  type ExchangeDetail,
  type GlobalMarket,
  type MarketsPage,
  type MarketTicker,
  type SearchResults,
  type TimeSeriesPoint,
  type TrendingCoin,
} from '@/types';

import { CACHE_LIFE } from '../cache';
import { env } from '../env';
import {
  nullIfNotFound,
  pathSegment,
  requestJson,
  withRateLimitStatus,
} from '../http';
import { createBoundedCache } from '../lru';
import {
  isReliableTicker,
  toCategory,
  toCoinChart,
  toCoinDetail,
  toCoinMarket,
  toExchange,
  toExchangeDetail,
  toExchangeVolumeChart,
  toGlobalMarket,
  toMarketTicker,
  toSearchCoinGecko,
  toTrendingCoin,
} from './mappers';
import {
  categoriesSchema,
  coinDetailSchema,
  exchangeDetailSchema,
  exchangeRatesSchema,
  exchangesSchema,
  exchangeVolumeChartSchema,
  globalSchema,
  marketChartSchema,
  marketsSchema,
  searchSchema,
  tickersSchema,
  trendingSchema,
} from './schemas';

const isPro = env.COINGECKO_API_PLAN === 'pro' && !!env.COINGECKO_API_KEY;

const BASE_URL = isPro
  ? 'https://pro-api.coingecko.com/api/v3'
  : 'https://api.coingecko.com/api/v3';

const AUTH_HEADERS: Record<string, string> = env.COINGECKO_API_KEY
  ? {
      [isPro ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key']: env.COINGECKO_API_KEY,
    }
  : {};

export const CHART_RANGES = isPro
  ? (['1', '7', '30', '90', '365', 'max'] as const)
  : (['1', '7', '30', '90', '365'] as const);

export type ChartRange = '1' | '7' | '30' | '90' | '365' | 'max';

export const MARKETS_PAGE_SIZE = 100;

const request = <TSchema extends z.ZodType>(
  schema: TSchema,
  path: string,
  query?: Record<string, string | number | boolean | undefined>,
) =>
  requestJson(schema, {
    source: 'CoinGecko',
    baseUrl: BASE_URL,
    path,
    query,
    headers: AUTH_HEADERS,
  });

export async function getGlobalMarket(): Promise<GlobalMarket> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return toGlobalMarket(await request(globalSchema, '/global'));
}

type MarketsQuery = {
  page?: number;
  perPage?: number;
  category?: string;
  ids?: string[];
};

const TOP_MARKETS_SIZE = 250;

const fetchMarkets = async (
  page: number,
  perPage: number,
  category?: string,
  idsKey?: string,
): Promise<MarketsPage> => {
  const coins = await request(marketsSchema, '/coins/markets', {
    vs_currency: 'usd',
    order: 'market_cap_desc',
    per_page: perPage,
    page,
    sparkline: true,
    price_change_percentage: '1h,24h,7d',
    category,
    ids: idsKey || undefined,
  });

  return {
    coins: coins.map(toCoinMarket),
    page,
    hasMore: !idsKey && coins.length === perPage,
    fetchedAt: Date.now(),
  };
};

async function getTopMarkets(): Promise<MarketsPage> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return fetchMarkets(1, TOP_MARKETS_SIZE);
}

const watchlistMarketsCache = createBoundedCache<MarketsPage>({
  maxEntries: 100,
  ttlMs: 60_000,
});

const searchCoinGeckoCache = createBoundedCache<
  Pick<SearchResults, 'coins' | 'exchanges'>
>({
  maxEntries: 200,
  ttlMs: 5 * 60_000,
});

const missingCoinCache = createBoundedCache<true>({
  maxEntries: 500,
  ttlMs: 60_000,
});

const missingExchangeCache = createBoundedCache<true>({
  maxEntries: 500,
  ttlMs: 60_000,
});

async function getMarketsCached(
  page: number,
  perPage: number,
  category: string,
): Promise<MarketsPage> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return fetchMarkets(page, perPage, category || undefined);
}

export async function getMarkets(
  query: MarketsQuery = {},
): Promise<MarketsPage> {
  const page = query.page ?? 1;
  const perPage = query.perPage ?? MARKETS_PAGE_SIZE;
  const category = query.category?.trim().toLowerCase() ?? '';
  const ids = query.ids?.length
    ? [...new Set(query.ids.map((id) => id.trim().toLowerCase()))]
        .filter(Boolean)
        .sort()
    : [];

  if (ids.length > 0) {
    const top = await getTopMarkets().catch(() => null);
    if (top) {
      const byId = new Map(top.coins.map((coin) => [coin.id, coin]));
      const fromTop = ids.flatMap((id) => {
        const match = byId.get(id);
        return match ? [match] : [];
      });
      if (fromTop.length === ids.length) {
        return {
          page: 1,
          coins: fromTop,
          hasMore: false,
          fetchedAt: top.fetchedAt,
        };
      }
    }

    const idsKey = ids.join(',');
    return watchlistMarketsCache.getOrLoad(idsKey, () =>
      fetchMarkets(1, ids.length, undefined, idsKey),
    );
  }

  const start = (page - 1) * perPage;
  const end = start + perPage;

  if (category || end > TOP_MARKETS_SIZE) {
    return withRateLimitStatus(
      'CoinGecko',
      getMarketsCached(page, perPage, category),
    );
  }

  // The movers cards rank the top 250 and the first two pages of the coins
  // table read ranks 1–200, so all of them share one cached snapshot.
  const top = await withRateLimitStatus('CoinGecko', getTopMarkets());
  return {
    ...top,
    page,
    coins: top.coins.slice(start, end),
    hasMore:
      top.coins.length > end ||
      (top.coins.length === TOP_MARKETS_SIZE && end === TOP_MARKETS_SIZE),
  };
}

async function getCoinCached(id: string): Promise<CoinDetail | null> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  const coin = await nullIfNotFound(
    request(coinDetailSchema, `/coins/${pathSegment(id)}`, {
      localization: false,
      tickers: false,
      community_data: false,
      developer_data: false,
      sparkline: false,
    }),
  );
  return coin && toCoinDetail(coin);
}

export async function getCoin(id: string): Promise<CoinDetail | null> {
  const normalized = id.toLowerCase();
  if (missingCoinCache.get(normalized)) return null;
  const coin = await withRateLimitStatus(
    'CoinGecko',
    getCoinCached(normalized),
  );
  if (!coin) missingCoinCache.set(normalized, true);
  return coin;
}

async function getCoinChartCached(
  id: string,
  days: ChartRange,
): Promise<CoinChart> {
  'use cache';
  cacheLife(days === '1' ? CACHE_LIFE.live : CACHE_LIFE.frequent);

  const chart = await request(
    marketChartSchema,
    `/coins/${pathSegment(id)}/market_chart`,
    { vs_currency: 'usd', days },
  );

  return toCoinChart(chart);
}

export const getCoinChart = (id: string, days: ChartRange) =>
  withRateLimitStatus('CoinGecko', getCoinChartCached(id.toLowerCase(), days));

async function getCoinTickersCached(
  id: string,
  symbol: string,
): Promise<MarketTicker[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { tickers } = await request(
    tickersSchema,
    `/coins/${pathSegment(id)}/tickers`,
    { order: 'volume_desc', depth: true, include_exchange_logo: true },
  );

  return tickers
    .filter(isReliableTicker)
    .map((ticker) => toMarketTicker(ticker, symbol));
}

export const getCoinTickers = (id: string, symbol: string) =>
  getCoinTickersCached(id.toLowerCase(), symbol);

export async function getTrending(): Promise<{
  coins: TrendingCoin[];
  fetchedAt: number;
}> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { coins } = await request(trendingSchema, '/search/trending');
  return { coins: coins.map(toTrendingCoin), fetchedAt: Date.now() };
}

export const searchCoinGecko = (query: string) => {
  const normalized = query.trim().toLowerCase();
  return searchCoinGeckoCache.getOrLoad(normalized, async () =>
    toSearchCoinGecko(
      await request(searchSchema, '/search', { query: normalized }),
    ),
  );
};

export async function getCategories(): Promise<Category[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const categories = await request(categoriesSchema, '/coins/categories', {
    order: 'market_cap_desc',
  });
  return categories.map(toCategory);
}

export async function isKnownCategory(id: string): Promise<boolean> {
  const normalized = id.trim().toLowerCase();
  try {
    const categories = await getCategories();
    return categories.some(
      (category) => category.id.toLowerCase() === normalized,
    );
  } catch {
    return true;
  }
}

export async function getExchanges(
  page = 1,
  perPage = 100,
): Promise<Exchange[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const exchanges = await request(exchangesSchema, '/exchanges', {
    per_page: perPage,
    page,
  });
  return exchanges.map(toExchange);
}

async function getExchangeCached(id: string): Promise<ExchangeDetail | null> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const exchange = await nullIfNotFound(
    request(exchangeDetailSchema, `/exchanges/${pathSegment(id)}`),
  );
  return exchange && toExchangeDetail(id, exchange);
}

export async function getExchange(id: string): Promise<ExchangeDetail | null> {
  const normalized = id.toLowerCase();
  if (missingExchangeCache.get(normalized)) return null;
  const exchange = await withRateLimitStatus(
    'CoinGecko',
    getExchangeCached(normalized),
  );
  if (!exchange) missingExchangeCache.set(normalized, true);
  return exchange;
}

async function getExchangeVolumeChartCached(
  id: string,
  days: 7 | 30 | 90 | 180 | 365,
): Promise<TimeSeriesPoint[]> {
  'use cache';
  cacheLife(CACHE_LIFE.slow);

  return toExchangeVolumeChart(
    await request(
      exchangeVolumeChartSchema,
      `/exchanges/${pathSegment(id)}/volume_chart`,
      { days },
    ),
  );
}

export const getExchangeVolumeChart = (
  id: string,
  days: 7 | 30 | 90 | 180 | 365 = 90,
) => getExchangeVolumeChartCached(id.toLowerCase(), days);

export async function getBtcUsdRate(): Promise<number | null> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { rates } = await request(exchangeRatesSchema, '/exchange_rates');
  return rates.usd?.value ?? null;
}
