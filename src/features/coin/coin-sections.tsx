import { connection } from 'next/server';

import { Section } from '@/components/data/section';
import { toPoolListRow } from '@/features/dex/pool-columns';
import { PoolsTable } from '@/features/dex/pools-table';
import { SOURCES } from '@/lib/site';
import { oldestFetch } from '@/lib/utils';
import {
  getCoinChart,
  CHART_RANGES,
  getCoinTickers,
} from '@/server/coingecko/api';
import { getCoinPools } from '@/server/geckoterminal/api';
import { type CoinDetail } from '@/types';

import { CoinChart } from './coin-chart';
import { TickersTable } from './tickers-table';

const INITIAL_RANGE = '7';

export async function CoinChartSection({ coin }: { coin: CoinDetail }) {
  await connection();
  const initialData = await getCoinChart(coin.id, INITIAL_RANGE);

  return (
    <CoinChart
      coinId={coin.id}
      coinName={coin.name}
      ranges={CHART_RANGES}
      initialRange={INITIAL_RANGE}
      initialData={initialData}
      initialFetchedAt={initialData.fetchedAt}
    />
  );
}

export async function CoinMarketsSection({ coin }: { coin: CoinDetail }) {
  await connection();
  const tickers = await getCoinTickers(coin.id, coin.symbol);

  return (
    <Section
      title={`${coin.name} markets`}
      description="Most active trading pairs by 24h volume. Stale and anomalous tickers are excluded."
      source={{
        name: 'CoinGecko',
        href: `${SOURCES.CoinGecko.coin(coin.id)}#markets`,
      }}
      contentClassName="p-0 pt-3"
    >
      <TickersTable
        tickers={tickers}
        label={`${coin.name} trading pairs`}
        context="coin"
      />
    </Section>
  );
}

export async function CoinPoolsSection({ coin }: { coin: CoinDetail }) {
  await connection();
  const pools = await getCoinPools(coin.platforms);

  return (
    <Section
      title="On-chain liquidity"
      description={`The most liquid pools in GeckoTerminal’s first page of results for ${coin.symbol} on up to three of its networks`}
      source={{ name: 'GeckoTerminal' }}
      updatedAt={oldestFetch(pools)}
      contentClassName="p-0 pt-3"
    >
      <PoolsTable
        pools={pools.map(toPoolListRow)}
        label={`${coin.name} DEX pools`}
        compact
        emptyTitle="No DEX pools found for this token’s contracts"
      />
    </Section>
  );
}
