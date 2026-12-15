import { type z } from 'zod';

import { shortenAddress } from '@/lib/format';
import {
  type Category,
  type CoinDetail,
  type CoinMarket,
  type Exchange,
  type ExchangeDetail,
  type MarketTicker,
  type TimeSeriesPoint,
  type TrendingCoin,
  type TrustScore,
} from '@/types';

import { htmlToText, safeUrl, safeUrls } from '../schema';
import {
  type categoriesSchema,
  type coinDetailSchema,
  type exchangeDetailSchema,
  type exchangesSchema,
  type marketChartSchema,
  type marketCoinSchema,
  type tickerSchema,
  type trendingSchema,
} from './schemas';

const TRUST_SCORES = new Set<string>(['green', 'yellow', 'red']);

// CoinGecko sends 168 hourly prices; 48 rounded points draw the same 128 px
// sparkline at a fraction of the JSON size while keeping first and last points.
const SPARKLINE_POINTS = 48;

const roundSignificant = (value: number) =>
  value === 0 ? 0 : Number(value.toPrecision(5));

const downsample = (prices: number[]) => {
  if (prices.length <= SPARKLINE_POINTS) return prices.map(roundSignificant);
  const step = (prices.length - 1) / (SPARKLINE_POINTS - 1);
  return Array.from({ length: SPARKLINE_POINTS }, (_, index) =>
    roundSignificant(prices[Math.round(index * step)]!),
  );
};

export const toCoinMarket = (
  coin: z.output<typeof marketCoinSchema>,
): CoinMarket => ({
  id: coin.id,
  symbol: coin.symbol.toUpperCase(),
  name: coin.name,
  image: safeUrl(coin.image),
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
  sparkline7d: downsample(
    (coin.sparkline_in_7d?.price ?? []).filter(
      (price): price is number => price !== null,
    ),
  ),
});

export const toCoinDetail = (
  coin: z.output<typeof coinDetailSchema>,
): CoinDetail => {
  const { market_data: market, links } = coin;

  return {
    id: coin.id,
    symbol: coin.symbol.toUpperCase(),
    name: coin.name,
    image: safeUrl(coin.image?.large ?? coin.image?.small),
    rank: coin.market_cap_rank,
    categories: (coin.categories ?? []).filter(
      (category): category is string => !!category,
    ),
    description: htmlToText(coin.description?.en),
    genesisDate: coin.genesis_date,
    hashingAlgorithm: coin.hashing_algorithm,
    links: {
      homepage: safeUrls(links?.homepage),
      whitepaper: safeUrl(links?.whitepaper),
      explorers: safeUrls(links?.blockchain_site),
      forums: safeUrls(links?.official_forum_url),
      chats: safeUrls(links?.chat_url),
      announcements: safeUrls(links?.announcement_url),
      twitter: links?.twitter_screen_name
        ? `https://x.com/${encodeURIComponent(links.twitter_screen_name)}`
        : null,
      telegram: links?.telegram_channel_identifier
        ? `https://t.me/${encodeURIComponent(links.telegram_channel_identifier)}`
        : null,
      reddit: safeUrl(links?.subreddit_url),
      repositories: safeUrls([
        ...(links?.repos_url?.github ?? []),
        ...(links?.repos_url?.bitbucket ?? []),
      ]),
    },
    platforms: Object.entries(coin.detail_platforms ?? {}).flatMap(
      ([platformId, platform]) =>
        platformId && platform?.contract_address
          ? [
              {
                platformId,
                address: platform.contract_address,
                decimals: platform.decimal_place,
              },
            ]
          : [],
    ),
    sentimentUpPercentage: coin.sentiment_votes_up_percentage,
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

const toSeries = (series: [number, number | null][]): TimeSeriesPoint[] => {
  const byTime = new Map<number, number>();
  for (const [time, value] of series) {
    if (value !== null && Number.isFinite(time)) {
      byTime.set(Math.floor(time / 1_000), value);
    }
  }
  return [...byTime.entries()]
    .map(([time, value]) => ({ time, value }))
    .sort((a, b) => a.time - b.time);
};

export const toCoinChart = (chart: z.output<typeof marketChartSchema>) => ({
  prices: toSeries(chart.prices),
  marketCaps: toSeries(chart.market_caps),
  volumes: toSeries(chart.total_volumes),
});

const isAddressLike = (value: string) => /^(0x)?[\da-f]{24,}$/i.test(value);

const assetLabel = (value: string) =>
  isAddressLike(value) ? shortenAddress(value) : value.toUpperCase();

export const toMarketTicker = (
  ticker: z.output<typeof tickerSchema>,
  baseSymbol?: string,
): MarketTicker => ({
  coinId: ticker.coin_id,
  exchangeId: ticker.market.identifier,
  exchangeName: ticker.market.name,
  exchangeLogo: safeUrl(ticker.market.logo),
  base:
    baseSymbol && isAddressLike(ticker.base)
      ? baseSymbol
      : assetLabel(ticker.base),
  target: assetLabel(ticker.target),
  priceUsd: ticker.converted_last?.usd ?? null,
  volumeUsd: ticker.converted_volume?.usd ?? null,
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
  image: safeUrl(item.small ?? item.thumb),
  rank: item.market_cap_rank,
  price: item.data?.price ?? null,
  change24h: item.data?.price_change_percentage_24h?.usd ?? null,
});

export const toCategory = (
  category: z.output<typeof categoriesSchema>[number],
): Category => ({
  id: category.id,
  name: category.name,
  marketCap: category.market_cap,
  change24h: category.market_cap_change_24h,
  volume24h: category.volume_24h,
  topCoinImages: safeUrls(category.top_3_coins),
});

export const toExchange = (
  exchange: z.output<typeof exchangesSchema>[number],
): Exchange => ({
  id: exchange.id,
  name: exchange.name,
  image: safeUrl(exchange.image),
  country: exchange.country,
  yearEstablished: exchange.year_established,
  url: safeUrl(exchange.url),
  trustScore: exchange.trust_score,
  trustScoreRank: exchange.trust_score_rank,
  volume24hBtc: exchange.trade_volume_24h_btc,
  hasTradingIncentive: !!exchange.has_trading_incentive,
});

const hostnameOf = (href: string) => {
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return 'Link';
  }
};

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
      href: exchange.twitter_handle
        ? `https://x.com/${encodeURIComponent(exchange.twitter_handle)}`
        : null,
    },
    { label: 'Telegram', href: safeUrl(exchange.telegram_url) },
    { label: 'Reddit', href: safeUrl(exchange.reddit_url) },
    { label: 'Facebook', href: safeUrl(exchange.facebook_url) },
    { label: other1 ? hostnameOf(other1) : 'Link', href: other1 },
    { label: other2 ? hostnameOf(other2) : 'Link', href: other2 },
  ].filter((link): link is { label: string; href: string } => {
    if (!link.href || seen.has(link.href)) return false;
    seen.add(link.href);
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
