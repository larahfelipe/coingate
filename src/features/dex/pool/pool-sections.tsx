import { connection } from 'next/server';

import {
  getPoolCandlesSnapshot,
  getPoolTradesSnapshot,
  POOL_INTERVALS,
} from '@/server/geckoterminal/api';
import { type Pool } from '@/types';

import { PoolChart } from './pool-chart';
import { PoolTrades } from './pool-trades';

const INITIAL_INTERVAL = '1h';

const pairLabel = (pool: Pool) =>
  `${pool.baseToken.symbol}/${pool.quoteToken.symbol}`;

export async function PoolChartSection({ pool }: { pool: Pool }) {
  await connection();
  const { candles, fetchedAt } = await getPoolCandlesSnapshot(
    pool.network.id,
    pool.address,
    INITIAL_INTERVAL,
  );

  return (
    <PoolChart
      network={pool.network.id}
      address={pool.address}
      pairLabel={pairLabel(pool)}
      intervals={POOL_INTERVALS}
      initialInterval={INITIAL_INTERVAL}
      initialCandles={candles}
      initialFetchedAt={fetchedAt}
    />
  );
}

export async function PoolTradesSection({ pool }: { pool: Pool }) {
  await connection();
  const { trades, fetchedAt } = await getPoolTradesSnapshot(
    pool.network.id,
    pool.address,
  );

  return (
    <PoolTrades
      network={pool.network.id}
      address={pool.address}
      baseSymbol={pool.baseToken.symbol}
      initialTrades={trades}
      initialFetchedAt={fetchedAt}
    />
  );
}
