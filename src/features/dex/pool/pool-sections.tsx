import { connection } from 'next/server';

import { Section } from '@/components/data/section';
import { SOURCES } from '@/lib/site';
import {
  getPoolCandles,
  getPoolTrades,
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
  const candles = await getPoolCandles(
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
      initialFetchedAt={pool.fetchedAt}
    />
  );
}

export async function PoolTradesSection({ pool }: { pool: Pool }) {
  await connection();
  const trades = await getPoolTrades(pool.network.id, pool.address);

  return (
    <Section
      title="Latest trades"
      description="Up to 50 of the most recent swaps, updated about once a minute"
      source={{
        name: 'GeckoTerminal',
        href: SOURCES.GeckoTerminal.pool(pool.network.id, pool.address),
      }}
      contentClassName="p-0 pt-3"
    >
      <PoolTrades
        network={pool.network.id}
        address={pool.address}
        baseSymbol={pool.baseToken.symbol}
        initialTrades={trades}
      />
    </Section>
  );
}
