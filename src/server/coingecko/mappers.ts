import { type z } from 'zod';

import { hostnameLabel, shortenAddress } from '@/lib/format';
import {
  type Category,
  type CoinDetail,
  type CoinMarket,
  type Exchange,
  type ExchangeDetail,
  type GlobalMarket,
  type MarketTicker,
  type SearchResults,
  type TimeSeriesPoint,
  type TrendingCoin,
  type TrustScore,
} from '@/types';

import {
  htmlToText,
  safeHttpsUrl,
  safeHttpsUrls,
  safeUrl,
  safeUrls,
} from '../schema';
import { toTimeSeries } from '../series';
import {
  type categoriesSchema,
  type coinDetailSchema,
  type exchangeDetailSchema,
  type exchangesSchema,
  type exchangeVolumeChartSchema,
  type globalSchema,
  type marketChartSchema,
  type marketCoinSchema,
  type searchSchema,
  type tickerSchema,
  type trendingSchema,
} from './schemas';

const TRUST_SCORES = new Set<string>(['green', 'yellow', 'red']);

// CoinGecko sends 168 hourly prices; 48 rounded points draw the same 128 px
// sparkline at a fraction of the JSON size while keeping first and last points.
const SPARKLINE_POINTS = 48;
const HEX_ADDRESS = /^(0x)?[\da-f]{24,}$/i;
const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,48}$/;

const roundSignificant = (value: number) =>
  value === 0 ? 0 : Number(value.toPrecision(5));

export const downsampleSparkline = (prices: number[]) => {
  if (prices.length <= SPARKLINE_POINTS) return prices.map(roundSignificant);
  const step = (prices.length - 1) / (SPARKLINE_POINTS - 1);
  return Array.from({ length: SPARKLINE_POINTS }, (_, index) =>
    roundSignificant(prices[Math.round(index * step)]!),
  );
};

const X_HOSTS = new Set(['x.com', 'twitter.com']);
const TELEGRAM_HOSTS = new Set(['t.me', 'telegram.me', 'telegram.dog']);
const REDDIT_HOSTS = new Set(['reddit.com', 'old.reddit.com']);
const FACEBOOK_HOSTS = new Set(['facebook.com', 'fb.com', 'm.facebook.com']);

const hasAllowedHost = (href: string, allowedHosts: ReadonlySet<string>) => {
  try {
    const host = new URL(href).hostname.replace(/^www\./, '').toLowerCase();
    return allowedHosts.has(host);
  } catch {
    return false;
  }
};

const safeHostedUrl = (
  value: string | null | undefined,
  allowedHosts: ReadonlySet<string>,
) => {
  const href = safeUrl(value);
  return href && hasAllowedHost(href, allowedHosts) ? href : null;
};

export const normalizeSocialUrl = (
  value: string | null | undefined,
  base: string,
  allowedHosts?: ReadonlySet<string>,
): string | null => {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    const href = safeUrl(trimmed);
    if (!href) return null;
    return allowedHosts && !hasAllowedHost(href, allowedHosts) ? null : href;
  }
  const handle = trimmed.replace(/^@+/, '').replace(/^\/+/, '');
  if (!handle || /\s/.test(handle)) return null;
  return safeUrl(`${base}/${encodeURIComponent(handle)}`);
};

const normalizeRedditUrl = (value: string | null | undefined) => {
  const href = safeHostedUrl(value, REDDIT_HOSTS);
  if (!href) return null;
  try {
    const url = new URL(href);
    // Reject CoinGecko's placeholder bare https://www.reddit.com URL.
    if (url.pathname.replace(/\/+$/, '') === '') {
      return null;
    }
    return href;
  } catch {
    return null;
  }
};

export const canonicalUrlKey = (href: string) => {
  try {
    const url = new URL(href);
    const host = url.hostname
      .replace(/^www\./, '')
      .toLowerCase()
      .replace(/^twitter\.com$/, 'x.com');
    const path = url.pathname.replace(/\/+$/, '');
    return `${host}${path}${url.search}`;
  } catch {
    return href;
  }
};

const dedupeUrls = (
  values: (string | null | undefined)[] | null | undefined,
) => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const href of safeUrls(values)) {
    const key = canonicalUrlKey(href);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(href);
    }
  }
  return out;
};

export const toGlobalMarket = ({
  data,
}: z.output<typeof globalSchema>): GlobalMarket => ({
  activeCryptocurrencies: data.active_cryptocurrencies,
  markets: data.markets,
  totalMarketCapUsd: data.total_market_cap.usd ?? null,
  totalVolumeUsd: data.total_volume.usd ?? null,
  marketCapChange24h: data.market_cap_change_percentage_24h_usd,
  dominance: Object.entries(data.market_cap_percentage)
    .flatMap(([symbol, share]) =>
      share !== null ? [{ symbol: symbol.toUpperCase(), share }] : [],
    )
    .sort((a, b) => b.share - a.share),
  updatedAt: data.updated_at * 1000,
});

export const toCoinMarket = (
  coin: z.output<typeof marketCoinSchema>,
): CoinMarket => ({
  id: coin.id,
  symbol: coin.symbol.toUpperCase(),
  name: coin.name,
  image: safeHttpsUrl(coin.image),
  rank: coin.market_cap_rank,
  price: coin.current_price,
  change1h: coin.price_change_percentage_1h_in_currency,
  change24h: coin.price_change_percentage_24h_in_currency,
  change7d: coin.price_change_percentage_7d_in_currency,
  marketCap: coin.market_cap,
  fdv: coin.fully_diluted_valuation,
  volume24h: coin.total_volume,
  circulatingSupply: coin.circulating_supply,
  maxSupply: coin.max_supply,
  sparkline7d: downsampleSparkline(
    (coin.sparkline_in_7d?.price ?? []).filter(
      (price): price is number => price !== null,
    ),
  ),
});

export const toCoinDetail = (
  coin: z.output<typeof coinDetailSchema>,
): CoinDetail => {
  const { market_data: market, links } = coin;
  const upVotes = coin.sentiment_votes_up_percentage;
  const downVotes = coin.sentiment_votes_down_percentage;
  // CoinGecko returns 0 / 0 rather than null when a coin has no votes.
  const hasSentimentVotes =
    upVotes !== null && (upVotes > 0 || (downVotes ?? 0) > 0);

  return {
    id: coin.id,
    symbol: coin.symbol.toUpperCase(),
    name: coin.name,
    image: safeHttpsUrl(coin.image?.large ?? coin.image?.small),
    rank: coin.market_cap_rank,
    categories: (coin.categories ?? []).filter(
      (category): category is string => !!category,
    ),
    description: htmlToText(coin.description?.en),
    genesisDate: coin.genesis_date,
    hashingAlgorithm: coin.hashing_algorithm,
    links: {
      homepage: dedupeUrls(links?.homepage),
      whitepaper: safeUrl(links?.whitepaper),
      explorers: dedupeUrls(links?.blockchain_site),
      forums: dedupeUrls(links?.official_forum_url),
      chats: dedupeUrls(links?.chat_url),
      announcements: dedupeUrls(links?.announcement_url),
      twitter: normalizeSocialUrl(
        links?.twitter_screen_name,
        'https://x.com',
        X_HOSTS,
      ),
      telegram: normalizeSocialUrl(
        links?.telegram_channel_identifier,
        'https://t.me',
        TELEGRAM_HOSTS,
      ),
      reddit: normalizeRedditUrl(links?.subreddit_url),
      repositories: dedupeUrls([
        ...(links?.repos_url?.github ?? []),
        ...(links?.repos_url?.bitbucket ?? []),
      ]),
    },
    platforms: Object.entries(coin.detail_platforms ?? {}).flatMap(
      ([platformId, platform]) =>
        platformId && platform?.contract_address
          ? [{ platformId, address: platform.contract_address }]
          : [],
    ),
    sentimentUpPercentage: hasSentimentVotes ? upVotes : null,
    watchlistUsers: coin.watchlist_portfolio_users,
    market: {
      price: market.current_price,
      changes: {
        h1: market.price_change_percentage_1h_in_currency,
        h24: market.price_change_percentage_24h_in_currency,
        d7: market.price_change_percentage_7d_in_currency,
        d14: market.price_change_percentage_14d_in_currency,
        d30: market.price_change_percentage_30d_in_currency,
        d60: market.price_change_percentage_60d_in_currency,
        d200: market.price_change_percentage_200d_in_currency,
        y1: market.price_change_percentage_1y_in_currency,
      },
      priceChange24hUsd: market.price_change_24h_in_currency,
      marketCap: market.market_cap,
      marketCapChange24h: market.market_cap_change_percentage_24h_in_currency,
      fdv: market.fully_diluted_valuation,
      volume24h: market.total_volume,
      high24h: market.high_24h,
      low24h: market.low_24h,
      circulatingSupply: market.circulating_supply,
      totalSupply: market.total_supply,
      maxSupply: market.max_supply,
      maxSupplyInfinite: market.max_supply_infinite ?? false,
      ath: market.ath,
      athChange: market.ath_change_percentage,
      athDate: market.ath_date,
      atl: market.atl,
      atlChange: market.atl_change_percentage,
      atlDate: market.atl_date,
      tvl: market.total_value_locked,
      mcapToTvl: market.mcap_to_tvl_ratio,
    },
    updatedAt: market.last_updated,
  };
};

const toMsSeries = (series: [number, number | null][]): TimeSeriesPoint[] =>
  toTimeSeries(
    series.map(([time, value]) => [Math.floor(time / 1_000), value] as const),
  );

export const toCoinChart = (
  chart: z.output<typeof marketChartSchema>,
  fetchedAt = Date.now(),
) => ({
  prices: toMsSeries(chart.prices),
  marketCaps: toMsSeries(chart.market_caps),
  volumes: toMsSeries(chart.total_volumes),
  fetchedAt,
});

export const toExchangeVolumeChart = (
  points: z.output<typeof exchangeVolumeChartSchema>,
): TimeSeriesPoint[] => toMsSeries(points);

export const isAddressLike = (value: string) =>
  HEX_ADDRESS.test(value) || BASE58_ADDRESS.test(value);

const assetLabel = (value: string) =>
  isAddressLike(value) ? shortenAddress(value) : value.toUpperCase();

export const toMarketTicker = (
  ticker: z.output<typeof tickerSchema>,
  baseSymbol?: string,
): MarketTicker => ({
  coinId: ticker.coin_id,
  exchangeId: ticker.market.identifier,
  exchangeName: ticker.market.name,
  exchangeLogo: safeHttpsUrl(ticker.market.logo),
  base:
    baseSymbol && isAddressLike(ticker.base)
      ? baseSymbol
      : assetLabel(ticker.base),
  target: assetLabel(ticker.target),
  priceUsd: ticker.converted_last,
  volumeUsd: ticker.converted_volume,
  spreadPercentage: ticker.bid_ask_spread_percentage,
  depthUpUsd: ticker.cost_to_move_up_usd,
  depthDownUsd: ticker.cost_to_move_down_usd,
  trustScore:
    ticker.trust_score && TRUST_SCORES.has(ticker.trust_score)
      ? (ticker.trust_score as TrustScore)
      : null,
  lastTradedAt: ticker.last_traded_at,
  tradeUrl: safeUrl(ticker.trade_url),
});

export const isReliableTicker = (ticker: z.output<typeof tickerSchema>) =>
  !ticker.is_anomaly && !ticker.is_stale;

export const toTrendingCoin = ({
  item,
}: z.output<typeof trendingSchema>['coins'][number]): TrendingCoin => ({
  id: item.id,
  name: item.name,
  symbol: item.symbol.toUpperCase(),
  image: safeHttpsUrl(item.small ?? item.thumb),
  rank: item.market_cap_rank,
  price: item.data?.price ?? null,
  change24h: item.data?.price_change_percentage_24h ?? null,
});

export const toSearchCoinGecko = (
  result: z.output<typeof searchSchema>,
): Pick<SearchResults, 'coins' | 'exchanges'> => ({
  coins: result.coins.slice(0, 8).map((coin) => ({
    id: coin.id,
    name: coin.name,
    symbol: coin.symbol.toUpperCase(),
    rank: coin.market_cap_rank,
    image: safeHttpsUrl(coin.large ?? coin.thumb),
  })),
  exchanges: result.exchanges.slice(0, 4).map((exchange) => ({
    id: exchange.id,
    name: exchange.name,
    image: safeHttpsUrl(exchange.large ?? exchange.thumb),
  })),
});

export const toCategory = (
  category: z.output<typeof categoriesSchema>[number],
): Category => ({
  id: category.id,
  name: category.name,
  marketCap: category.market_cap,
  change24h: category.market_cap_change_24h,
  volume24h: category.volume_24h,
  topCoinImages: safeHttpsUrls(category.top_3_coins),
});

export const toExchange = (
  exchange: z.output<typeof exchangesSchema>[number],
): Exchange => ({
  id: exchange.id,
  name: exchange.name,
  image: safeHttpsUrl(exchange.image),
  country: exchange.country,
  yearEstablished: exchange.year_established,
  trustScore: exchange.trust_score,
  trustScoreRank: exchange.trust_score_rank,
  volume24hBtc: exchange.trade_volume_24h_btc,
  hasTradingIncentive: !!exchange.has_trading_incentive,
});

export const toExchangeDetail = (
  id: string,
  exchange: z.output<typeof exchangeDetailSchema>,
): ExchangeDetail => {
  const seen = new Set<string>();
  const other1 = safeUrl(exchange.other_url_1);
  const other2 = safeUrl(exchange.other_url_2);
  const links = [
    { label: 'Website', href: safeUrl(exchange.url) },
    {
      label: 'X',
      href: normalizeSocialUrl(
        exchange.twitter_handle,
        'https://x.com',
        X_HOSTS,
      ),
    },
    {
      label: 'Telegram',
      href: normalizeSocialUrl(
        exchange.telegram_url,
        'https://t.me',
        TELEGRAM_HOSTS,
      ),
    },
    { label: 'Reddit', href: normalizeRedditUrl(exchange.reddit_url) },
    {
      label: 'Facebook',
      href: safeHostedUrl(exchange.facebook_url, FACEBOOK_HOSTS),
    },
    { label: other1 ? hostnameLabel(other1) : 'Link', href: other1 },
    { label: other2 ? hostnameLabel(other2) : 'Link', href: other2 },
  ].filter((link): link is { label: string; href: string } => {
    if (!link.href) return false;
    const key = canonicalUrlKey(link.href);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    ...toExchange({ ...exchange, id }),
    description: htmlToText(exchange.description),
    centralized: exchange.centralized ?? null,
    notice: htmlToText(
      [exchange.alert_notice, exchange.public_notice]
        .filter(Boolean)
        .join('\n\n'),
    ),
    links,
    coins: exchange.coins,
    pairs: exchange.pairs,
    tickers: (exchange.tickers ?? [])
      .filter(isReliableTicker)
      .map((ticker) => toMarketTicker(ticker)),
  };
};
