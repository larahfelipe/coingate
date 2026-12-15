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
import { pathSegment, requestJson, UpstreamError } from '../http';
import { safeUrl } from '../schema';
import {
  isReliableTicker,
  toCategory,
  toCoinChart,
  toCoinDetail,
  toCoinMarket,
  toExchange,
  toExchangeDetail,
  toMarketTicker,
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

const isNotFound = (error: unknown) =>
  error instanceof UpstreamError && error.status === 404;

export async function getGlobalMarket(): Promise<GlobalMarket> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  const { data } = await request(globalSchema, '/global');

  return {
    activeCryptocurrencies: data.active_cryptocurrencies,
    markets: data.markets,
    totalMarketCapUsd: data.total_market_cap.usd ?? null,
    totalVolumeUsd: data.total_volume.usd ?? null,
    marketCapChange24h: data.market_cap_change_percentage_24h_usd,
    dominance: Object.entries(data.market_cap_percentage)
      .map(([symbol, share]) => ({ symbol: symbol.toUpperCase(), share }))
      .sort((a, b) => b.share - a.share),
    updatedAt: data.updated_at * 1000,
  };
}

type MarketsQuery = {
  page?: number;
  perPage?: number;
  category?: string;
  ids?: string[];
};

const TOP_MARKETS_SIZE = 250;

const fetchMarkets = async ({
  page = 1,
  perPage = MARKETS_PAGE_SIZE,
  category,
  ids,
}: MarketsQuery): Promise<MarketsPage> => {
  const coins = await request(marketsSchema, '/coins/markets', {
    vs_currency: 'usd',
    order: 'market_cap_desc',
    per_page: perPage,
    page,
    sparkline: true,
    price_change_percentage: '1h,24h,7d',
    category,
    ids: ids?.length ? ids.join(',') : undefined,
  });

  return {
    coins: coins.map(toCoinMarket),
    page,
    hasMore: !ids?.length && coins.length === perPage,
    fetchedAt: Date.now(),
  };
};

async function getTopMarkets(): Promise<MarketsPage> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  return fetchMarkets({ page: 1, perPage: TOP_MARKETS_SIZE });
}

export async function getMarkets(
  query: MarketsQuery = {},
): Promise<MarketsPage> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  const { page = 1, perPage = MARKETS_PAGE_SIZE, category, ids } = query;
  const start = (page - 1) * perPage;
  const end = start + perPage;

  if (category || ids?.length || end > TOP_MARKETS_SIZE) {
    return fetchMarkets(query);
  }

  // The movers cards rank the top 250 and the first two pages of the coins
  // table read ranks 1–200, so all of them share one cached snapshot.
  const top = await getTopMarkets();
  return {
    ...top,
    page,
    coins: top.coins.slice(start, end),
    hasMore: top.coins.length >= end,
  };
}

export async function getCoin(id: string): Promise<CoinDetail | null> {
  'use cache';
  cacheLife(CACHE_LIFE.live);

  try {
    const coin = await request(coinDetailSchema, `/coins/${pathSegment(id)}`, {
      localization: false,
      tickers: false,
      community_data: false,
      developer_data: false,
      sparkline: false,
    });
    return toCoinDetail(coin);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function getCoinChart(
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

export async function getCoinTickers(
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

export async function getTrending(): Promise<{
  coins: TrendingCoin[];
  fetchedAt: number;
}> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { coins } = await request(trendingSchema, '/search/trending');
  return { coins: coins.map(toTrendingCoin), fetchedAt: Date.now() };
}

export async function searchCoinGecko(
  query: string,
): Promise<Pick<SearchResults, 'coins' | 'exchanges'>> {
  'use cache';
  cacheLife(CACHE_LIFE.slow);

  const result = await request(searchSchema, '/search', { query });

  return {
    coins: result.coins.slice(0, 8).map((coin) => ({
      id: coin.id,
      name: coin.name,
      symbol: coin.symbol.toUpperCase(),
      rank: coin.market_cap_rank,
      image: safeUrl(coin.large ?? coin.thumb),
    })),
    exchanges: result.exchanges.slice(0, 4).map((exchange) => ({
      id: exchange.id,
      name: exchange.name,
      image: safeUrl(exchange.large ?? exchange.thumb),
    })),
  };
}

export async function getCategories(): Promise<Category[]> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const categories = await request(categoriesSchema, '/coins/categories', {
    order: 'market_cap_desc',
  });
  return categories.map(toCategory);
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

export async function getExchange(id: string): Promise<ExchangeDetail | null> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  try {
    const exchange = await request(
      exchangeDetailSchema,
      `/exchanges/${pathSegment(id)}`,
    );
    return toExchangeDetail(id, exchange);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function getExchangeVolumeChart(
  id: string,
  days: 7 | 30 | 90 | 180 | 365 = 90,
): Promise<TimeSeriesPoint[]> {
  'use cache';
  cacheLife(CACHE_LIFE.slow);

  const points = await request(
    exchangeVolumeChartSchema,
    `/exchanges/${pathSegment(id)}/volume_chart`,
    { days },
  );

  const byTime = new Map<number, number>();
  for (const [time, volume] of points) {
    const value = Number(volume);
    if (Number.isFinite(value) && Number.isFinite(time)) {
      byTime.set(Math.floor(time / 1_000), value);
    }
  }

  return [...byTime.entries()]
    .map(([time, value]) => ({ time, value }))
    .sort((a, b) => a.time - b.time);
}

export async function getBtcUsdRate(): Promise<number | null> {
  'use cache';
  cacheLife(CACHE_LIFE.frequent);

  const { rates } = await request(exchangeRatesSchema, '/exchange_rates');
  return rates.usd?.value ?? null;
}
