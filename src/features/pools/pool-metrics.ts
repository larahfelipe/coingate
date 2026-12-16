import { type PoolTokenSummary } from '@/features/dex/pool-row';
import { isFiniteNumber } from '@/lib/format';
import { type Pool } from '@/types';

const DAYS_PER_YEAR = 365;

export const feeRateOf = (pool: Pick<Pool, 'feePercentage'>) =>
  isFiniteNumber(pool.feePercentage) && pool.feePercentage >= 0
    ? pool.feePercentage / 100
    : null;

export const estimatedDailyFees = (
  volumeUsd: number | null,
  feeRate: number | null,
) =>
  isFiniteNumber(volumeUsd) &&
  volumeUsd >= 0 &&
  isFiniteNumber(feeRate) &&
  feeRate >= 0
    ? volumeUsd * feeRate
    : null;

export const estimatedFeeApr = (
  dailyFeesUsd: number | null,
  liquidityUsd: number | null,
) =>
  isFiniteNumber(dailyFeesUsd) &&
  dailyFeesUsd >= 0 &&
  isFiniteNumber(liquidityUsd) &&
  liquidityUsd > 0
    ? ((dailyFeesUsd * DAYS_PER_YEAR) / liquidityUsd) * 100
    : null;

export const volumeToTvl = (pool: Pool) =>
  isFiniteNumber(pool.volumeUsd.h24) &&
  pool.volumeUsd.h24 >= 0 &&
  isFiniteNumber(pool.liquidityUsd) &&
  pool.liquidityUsd > 0
    ? pool.volumeUsd.h24 / pool.liquidityUsd
    : null;

export const poolEstimates = (pool: Pool) => {
  const dailyFees = estimatedDailyFees(pool.volumeUsd.h24, feeRateOf(pool));
  return {
    dailyFees,
    feeApr: estimatedFeeApr(dailyFees, pool.liquidityUsd),
    volumeToTvl: volumeToTvl(pool),
  };
};

export type ExplorerPoolRow = {
  id: string;
  address: string;
  name: string;
  network: { id: string; name: string };
  dexName: string;
  baseToken: PoolTokenSummary;
  quoteToken: PoolTokenSummary;
  feePercentage: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
  dailyFees: number | null;
  feeApr: number | null;
  volumeToTvl: number | null;
};

export const toExplorerPoolRow = (pool: Pool): ExplorerPoolRow => ({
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
  feePercentage: pool.feePercentage,
  liquidityUsd: pool.liquidityUsd,
  volume24hUsd: pool.volumeUsd.h24,
  createdAt: pool.createdAt,
  ...poolEstimates(pool),
});
