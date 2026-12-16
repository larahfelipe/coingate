import { type Pool } from '@/types';

export type PoolTokenSummary = {
  name: string;
  symbol: string;
  image: string | null;
};

export type PoolListRow = {
  id: string;
  address: string;
  name: string;
  network: { id: string; name: string };
  dexName: string;
  baseToken: PoolTokenSummary;
  quoteToken: PoolTokenSummary;
  priceUsd: number | null;
  priceChange: { h1: number | null; h6: number | null; h24: number | null };
  txns24h: { total: number | null; buys: number | null; sells: number | null };
  volume24hUsd: number | null;
  liquidityUsd: number | null;
  fdvUsd: number | null;
  createdAt: string | null;
};

export const toPoolListRow = (pool: Pool): PoolListRow => ({
  id: pool.id,
  address: pool.address,
  name: pool.name,
  network: pool.network,
  dexName: pool.dex.name,
  baseToken: {
    name: pool.baseToken.name,
    symbol: pool.baseToken.symbol,
    image: pool.baseToken.image,
  },
  quoteToken: {
    name: pool.quoteToken.name,
    symbol: pool.quoteToken.symbol,
    image: pool.quoteToken.image,
  },
  priceUsd: pool.priceUsd,
  priceChange: {
    h1: pool.priceChange.h1,
    h6: pool.priceChange.h6,
    h24: pool.priceChange.h24,
  },
  txns24h: {
    total: pool.transactions.h24.total,
    buys: pool.transactions.h24.buys,
    sells: pool.transactions.h24.sells,
  },
  volume24hUsd: pool.volumeUsd.h24,
  liquidityUsd: pool.liquidityUsd,
  fdvUsd: pool.fdvUsd,
  createdAt: pool.createdAt,
});
