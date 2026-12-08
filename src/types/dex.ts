export type DexNetwork = {
  id: string;
  name: string;
  coingeckoPlatformId: string | null;
};

export type PoolToken = {
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  coingeckoId: string | null;
};

export type TimeframeValues = {
  m5: number | null;
  h1: number | null;
  h6: number | null;
  h24: number | null;
};

export type PoolTransactions = {
  buys: number | null;
  sells: number | null;
  total: number | null;
  buyers: number | null;
  sellers: number | null;
};

export type Pool = {
  id: string;
  address: string;
  name: string;
  network: { id: string; name: string };
  dex: { id: string; name: string };
  baseToken: PoolToken;
  quoteToken: PoolToken;
  priceUsd: number | null;
  priceInQuote: number | null;
  quotePriceUsd: number | null;
  // In pool lists, read from the pool name when GeckoTerminal leaves it out.
  feePercentage: number | null;
  priceChange: TimeframeValues;
  volumeUsd: TimeframeValues;
  transactions: { h1: PoolTransactions; h24: PoolTransactions };
  liquidityUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  createdAt: string | null;
  fetchedAt: number;
};

export type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type PoolTrade = {
  id: string;
  kind: 'buy' | 'sell';
  timestamp: string;
  txHash: string;
  maker: string;
  baseAmount: number | null;
  priceUsd: number | null;
  volumeUsd: number | null;
};
