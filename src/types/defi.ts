import { type TimeSeriesPoint } from './market';

export type ChainTvl = {
  name: string;
  tvl: number;
  tokenSymbol: string | null;
  geckoId: string | null;
  share: number;
};

export type ProtocolTvl = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  category: string | null;
  chains: string[];
  tvl: number;
  totalTvl: number;
  change1d: number | null;
  change7d: number | null;
  marketCap: number | null;
  url: string | null;
};

export type DefiOverview = {
  totalTvl: number | null;
  change1d: number | null;
  change7d: number | null;
  history: TimeSeriesPoint[];
  chains: ChainTvl[];
  fetchedAt: number;
};
