import { isFiniteNumber } from '@/lib/format';
import { type Pool } from '@/types';

const DAYS_PER_YEAR = 365;

export const feeRateOf = (pool: Pick<Pool, 'feePercentage'>) =>
  isFiniteNumber(pool.feePercentage) ? pool.feePercentage / 100 : null;

export const estimatedDailyFees = (
  volumeUsd: number | null,
  feeRate: number | null,
) =>
  isFiniteNumber(volumeUsd) && isFiniteNumber(feeRate)
    ? volumeUsd * feeRate
    : null;

export const estimatedFeeApr = (
  dailyFeesUsd: number | null,
  liquidityUsd: number | null,
) =>
  isFiniteNumber(dailyFeesUsd) &&
  isFiniteNumber(liquidityUsd) &&
  liquidityUsd > 0
    ? ((dailyFeesUsd * DAYS_PER_YEAR) / liquidityUsd) * 100
    : null;

export const volumeToTvl = (pool: Pool) =>
  isFiniteNumber(pool.volumeUsd.h24) &&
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
