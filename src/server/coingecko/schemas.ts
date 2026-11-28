import { z } from 'zod';

import {
  decimal,
  nullableNumber,
  nullableString,
  usdDate,
  usdValue,
} from '../schema';

const numberRecord = z.record(z.string(), z.number());

export const globalSchema = z.object({
  data: z.object({
    active_cryptocurrencies: z.number(),
    markets: z.number(),
    total_market_cap: numberRecord,
    total_volume: numberRecord,
    market_cap_percentage: numberRecord,
    market_cap_change_percentage_24h_usd: nullableNumber,
    updated_at: z.number(),
  }),
});

export const marketCoinSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  image: nullableString,
  current_price: nullableNumber,
  market_cap: nullableNumber,
  market_cap_rank: nullableNumber,
  fully_diluted_valuation: nullableNumber,
  total_volume: nullableNumber,
  high_24h: nullableNumber,
  low_24h: nullableNumber,
  circulating_supply: nullableNumber,
  total_supply: nullableNumber,
  max_supply: nullableNumber,
  ath: nullableNumber,
  ath_change_percentage: nullableNumber,
  last_updated: nullableString,
  sparkline_in_7d: z
    .object({ price: z.array(z.number().nullable()) })
    .nullish(),
  price_change_percentage_1h_in_currency: nullableNumber,
  price_change_percentage_24h_in_currency: nullableNumber,
  price_change_percentage_7d_in_currency: nullableNumber,
});

export const marketsSchema = z.array(marketCoinSchema);

export const coinDetailSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  categories: z.array(z.string().nullable()).nullish(),
  description: z.object({ en: nullableString }).nullish(),
  hashing_algorithm: nullableString,
  genesis_date: nullableString,
  image: z.object({ large: nullableString, small: nullableString }).nullish(),
  market_cap_rank: nullableNumber,
  sentiment_votes_up_percentage: nullableNumber,
  watchlist_portfolio_users: nullableNumber,
  detail_platforms: z
    .record(
      z.string(),
      z
        .object({
          decimal_place: nullableNumber,
          contract_address: nullableString,
        })
        .nullable(),
    )
    .nullish(),
  links: z
    .object({
      homepage: z.array(z.string()).nullish(),
      whitepaper: nullableString,
      blockchain_site: z.array(z.string()).nullish(),
      official_forum_url: z.array(z.string()).nullish(),
      chat_url: z.array(z.string()).nullish(),
      announcement_url: z.array(z.string()).nullish(),
      twitter_screen_name: nullableString,
      telegram_channel_identifier: nullableString,
      subreddit_url: nullableString,
      repos_url: z
        .object({
          github: z.array(z.string()).nullish(),
          bitbucket: z.array(z.string()).nullish(),
        })
        .nullish(),
    })
    .nullish(),
  market_data: z.object({
    current_price: usdValue,
    total_value_locked: z
      .union([z.object({ usd: nullableNumber }), z.number()])
      .nullish()
      .transform((value) =>
        typeof value === 'number' ? value : (value?.usd ?? null),
      ),
    mcap_to_tvl_ratio: decimal,
    ath: usdValue,
    ath_change_percentage: usdValue,
    ath_date: usdDate,
    atl: usdValue,
    atl_change_percentage: usdValue,
    atl_date: usdDate,
    market_cap: usdValue,
    fully_diluted_valuation: usdValue,
    total_volume: usdValue,
    high_24h: usdValue,
    low_24h: usdValue,
    price_change_24h_in_currency: usdValue,
    price_change_percentage_1h_in_currency: usdValue,
    price_change_percentage_24h_in_currency: usdValue,
    price_change_percentage_7d_in_currency: usdValue,
    price_change_percentage_14d_in_currency: usdValue,
    price_change_percentage_30d_in_currency: usdValue,
    price_change_percentage_60d_in_currency: usdValue,
    price_change_percentage_200d_in_currency: usdValue,
    price_change_percentage_1y_in_currency: usdValue,
    market_cap_change_percentage_24h_in_currency: usdValue,
    total_supply: nullableNumber,
    max_supply: nullableNumber,
    max_supply_infinite: z.boolean().nullish(),
    circulating_supply: nullableNumber,
    last_updated: nullableString,
  }),
});

const seriesSchema = z.array(z.tuple([z.number(), z.number().nullable()]));

export const marketChartSchema = z.object({
  prices: seriesSchema,
  market_caps: seriesSchema,
  total_volumes: seriesSchema,
});

export const tickerSchema = z.object({
  base: z.string(),
  target: z.string(),
  coin_id: nullableString,
  target_coin_id: nullableString,
  market: z.object({
    name: z.string(),
    identifier: z.string(),
    logo: nullableString,
  }),
  converted_last: z.object({ usd: nullableNumber }).nullish(),
  converted_volume: z.object({ usd: nullableNumber }).nullish(),
  cost_to_move_up_usd: nullableNumber,
  cost_to_move_down_usd: nullableNumber,
  trust_score: nullableString,
  bid_ask_spread_percentage: nullableNumber,
  last_traded_at: nullableString,
  is_anomaly: z.boolean().nullish(),
  is_stale: z.boolean().nullish(),
  trade_url: nullableString,
});

export const tickersSchema = z.object({ tickers: z.array(tickerSchema) });

export const trendingSchema = z.object({
  coins: z.array(
    z.object({
      item: z.object({
        id: z.string(),
        name: z.string(),
        symbol: z.string(),
        market_cap_rank: nullableNumber,
        small: nullableString,
        thumb: nullableString,
        data: z
          .object({
            price: decimal,
            price_change_percentage_24h: z
              .object({ usd: nullableNumber })
              .nullish(),
          })
          .nullish(),
      }),
    }),
  ),
});

export const searchSchema = z.object({
  coins: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      symbol: z.string(),
      market_cap_rank: nullableNumber,
      large: nullableString,
      thumb: nullableString,
    }),
  ),
  exchanges: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      large: nullableString,
      thumb: nullableString,
    }),
  ),
});

export const categoriesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    market_cap: nullableNumber,
    market_cap_change_24h: nullableNumber,
    volume_24h: nullableNumber,
    top_3_coins: z.array(z.string()).nullish(),
  }),
);

const exchangeFields = {
  id: z.string(),
  name: z.string(),
  year_established: nullableNumber,
  country: nullableString,
  url: nullableString,
  image: nullableString,
  has_trading_incentive: z.boolean().nullish(),
  trust_score: nullableNumber,
  trust_score_rank: nullableNumber,
  trade_volume_24h_btc: nullableNumber,
  trade_volume_24h_btc_normalized: nullableNumber,
};

export const exchangesSchema = z.array(z.object(exchangeFields));

export const exchangeDetailSchema = z.object({
  ...exchangeFields,
  id: z.string().optional(),
  description: nullableString,
  centralized: z.boolean().nullish(),
  public_notice: nullableString,
  alert_notice: nullableString,
  facebook_url: nullableString,
  reddit_url: nullableString,
  telegram_url: nullableString,
  twitter_handle: nullableString,
  other_url_1: nullableString,
  other_url_2: nullableString,
  coins: nullableNumber,
  pairs: nullableNumber,
  tickers: z.array(tickerSchema).nullish(),
});

export const exchangeVolumeChartSchema = z.array(
  z.tuple([z.number(), z.union([z.string(), z.number()])]),
);

export const exchangeRatesSchema = z.object({
  rates: z.record(
    z.string(),
    z.object({ name: z.string(), unit: z.string(), value: z.number() }),
  ),
});
