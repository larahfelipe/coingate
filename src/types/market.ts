export type GlobalMarket = {
  activeCryptocurrencies: number;
  markets: number;
  totalMarketCapUsd: number | null;
  totalVolumeUsd: number | null;
  marketCapChange24h: number | null;
  dominance: { symbol: string; share: number }[];
  updatedAt: number;
};

export type CoinMarket = {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  rank: number | null;
  price: number | null;
  change1h: number | null;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  fdv: number | null;
  volume24h: number | null;
  high24h: number | null;
  low24h: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  maxSupply: number | null;
  ath: number | null;
  athChange: number | null;
  sparkline7d: number[];
  updatedAt: string | null;
};

export type MarketsPage = {
  coins: CoinMarket[];
  page: number;
  hasMore: boolean;
  fetchedAt: number;
};

export type PriceChanges = {
  h1: number | null;
  h24: number | null;
  d7: number | null;
  d14: number | null;
  d30: number | null;
  d60: number | null;
  d200: number | null;
  y1: number | null;
};

export type CoinPlatform = {
  platformId: string;
  address: string;
  decimals: number | null;
};

export type CoinLinks = {
  homepage: string[];
  whitepaper: string | null;
  explorers: string[];
  forums: string[];
  chats: string[];
  announcements: string[];
  twitter: string | null;
  telegram: string | null;
  reddit: string | null;
  repositories: string[];
};

export type CoinDetail = {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  rank: number | null;
  categories: string[];
  description: string;
  genesisDate: string | null;
  hashingAlgorithm: string | null;
  links: CoinLinks;
  platforms: CoinPlatform[];
  sentimentUpPercentage: number | null;
  watchlistUsers: number | null;
  market: {
    price: number | null;
    changes: PriceChanges;
    priceChange24hUsd: number | null;
    marketCap: number | null;
    marketCapChange24h: number | null;
    fdv: number | null;
    volume24h: number | null;
    high24h: number | null;
    low24h: number | null;
    circulatingSupply: number | null;
    totalSupply: number | null;
    maxSupply: number | null;
    maxSupplyInfinite: boolean;
    ath: number | null;
    athChange: number | null;
    athDate: string | null;
    atl: number | null;
    atlChange: number | null;
    atlDate: string | null;
    tvl: number | null;
    mcapToTvl: number | null;
  };
  updatedAt: string | null;
};

export type TimeSeriesPoint = { time: number; value: number };

export type CoinChart = {
  prices: TimeSeriesPoint[];
  marketCaps: TimeSeriesPoint[];
  volumes: TimeSeriesPoint[];
};

export type TrustScore = 'green' | 'yellow' | 'red';

export type MarketTicker = {
  coinId: string | null;
  exchangeId: string;
  exchangeName: string;
  exchangeLogo: string | null;
  base: string;
  target: string;
  priceUsd: number | null;
  volumeUsd: number | null;
  spreadPercentage: number | null;
  depthUpUsd: number | null;
  depthDownUsd: number | null;
  trustScore: TrustScore | null;
  lastTradedAt: string | null;
  tradeUrl: string | null;
};

export type TrendingCoin = {
  id: string;
  name: string;
  symbol: string;
  image: string | null;
  rank: number | null;
  price: number | null;
  change24h: number | null;
};

export type Category = {
  id: string;
  name: string;
  marketCap: number | null;
  change24h: number | null;
  volume24h: number | null;
  topCoinImages: string[];
};

export type Exchange = {
  id: string;
  name: string;
  image: string | null;
  country: string | null;
  yearEstablished: number | null;
  url: string | null;
  trustScore: number | null;
  trustScoreRank: number | null;
  volume24hBtc: number | null;
  volume24hBtcNormalized: number | null;
  hasTradingIncentive: boolean;
};

export type ExchangeDetail = Exchange & {
  description: string;
  centralized: boolean | null;
  notice: string;
  links: { label: string; href: string }[];
  coins: number | null;
  pairs: number | null;
  tickers: MarketTicker[];
};

export type SearchResults = {
  coins: {
    id: string;
    name: string;
    symbol: string;
    rank: number | null;
    image: string | null;
  }[];
  exchanges: { id: string; name: string; image: string | null }[];
  pools: {
    id: string;
    network: string;
    networkName: string;
    address: string;
    name: string;
    dexName: string;
    liquidityUsd: number | null;
  }[];
};
