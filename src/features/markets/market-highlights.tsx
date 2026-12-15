import { connection } from 'next/server';

import { CompactUsd } from '@/components/data/compact-usd';
import { InfoTip } from '@/components/data/info-tip';
import { PercentChange } from '@/components/data/percent-change';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { EmptyState } from '@/components/data/states';
import { formatCompactUsd, formatPercent, isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  getGlobalMarket,
  getMarkets,
  getTrending,
} from '@/server/coingecko/api';
import { type CoinMarket } from '@/types';

import { CoinList } from './coin-list';

const HIGHLIGHT_COUNT = 5;
const MOVERS_UNIVERSE = 250;
const DOMINANCE_SEGMENTS = 3;
const DOMINANCE_COLORS = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3'] as const;

export async function MarketOverviewCard() {
  await connection();
  const market = await getGlobalMarket();
  const leaders = market.dominance
    .slice(0, DOMINANCE_SEGMENTS)
    .map((item, index) => ({
      ...item,
      color: DOMINANCE_COLORS[index] ?? 'bg-muted-foreground/30',
    }));
  const others = Math.max(
    0,
    100 - leaders.reduce((sum, item) => sum + item.share, 0),
  );
  const segments = [
    ...leaders,
    ...(others > 0
      ? [{ symbol: 'Others', share: others, color: 'bg-muted-foreground/30' }]
      : []),
  ];

  return (
    <Section
      title="Market overview"
      source={{ name: 'CoinGecko' }}
      updatedAt={market.updatedAt}
    >
      <StatList className="grid-cols-2 gap-y-4 sm:grid-cols-2 lg:grid-cols-2">
        <Stat
          label="Market cap"
          value={<CompactUsd value={market.totalMarketCapUsd} />}
          sub={<PercentChange value={market.marketCapChange24h} period="24h" />}
        />

        <Stat
          label="24h volume"
          value={<CompactUsd value={market.totalVolumeUsd} />}
        />
      </StatList>

      <figure className="mt-5 flex flex-col gap-2.5">
        <figcaption className="flex items-center gap-1 text-xs text-muted-foreground">
          Market cap dominance
          <InfoTip label="market cap dominance">
            Each coin’s share of total market cap, as reported by CoinGecko.
            Others is calculated as 100% minus the three largest shares.
          </InfoTip>
        </figcaption>

        <div
          className="flex h-2 gap-0.5 overflow-hidden rounded-full"
          aria-hidden="true"
        >
          {segments
            .filter((segment) => segment.share > 0)
            .map((segment) => (
              <div
                key={segment.symbol}
                style={{ flexGrow: segment.share }}
                className={cn(
                  'min-w-0.5 first:rounded-l-full last:rounded-r-full',
                  segment.color,
                )}
              />
            ))}
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {segments.map((segment) => (
            <li key={segment.symbol} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn('size-2 rounded-full', segment.color)}
              />

              <span className="text-muted-foreground">{segment.symbol}</span>

              <span className="font-medium tabular">
                {formatPercent(segment.share)}
              </span>
            </li>
          ))}
        </ul>
      </figure>
    </Section>
  );
}

export async function TrendingCard() {
  await connection();
  const { coins: trending, fetchedAt } = await getTrending();

  return (
    <Section
      title="Trending"
      description="Most searched on CoinGecko in the last 24 hours"
      source={{
        name: 'CoinGecko',
        href: 'https://www.coingecko.com/en/highlights/trending-crypto',
      }}
      updatedAt={fetchedAt}
    >
      {trending.length ? (
        <CoinList
          coins={trending.slice(0, HIGHLIGHT_COUNT)}
          label="Trending coins"
        />
      ) : (
        <EmptyState title="No trending data" className="py-6" />
      )}
    </Section>
  );
}

const byChange = (direction: 1 | -1) => (a: CoinMarket, b: CoinMarket) =>
  direction * ((b.change24h ?? 0) - (a.change24h ?? 0));

async function MoversCard({ kind }: { kind: 'gainers' | 'losers' }) {
  await connection();
  const { coins, fetchedAt } = await getMarkets({
    page: 1,
    perPage: MOVERS_UNIVERSE,
  });
  const isGainers = kind === 'gainers';
  const movers = coins
    .filter(
      (coin) =>
        coin.change24h !== null &&
        (isGainers ? coin.change24h > 0 : coin.change24h < 0),
    )
    .sort(byChange(isGainers ? 1 : -1))
    .slice(0, HIGHLIGHT_COUNT);

  return (
    <Section
      title={isGainers ? 'Top gainers' : 'Top losers'}
      description={`Among the top ${MOVERS_UNIVERSE} coins by market cap`}
      source={{ name: 'CoinGecko' }}
      updatedAt={fetchedAt}
    >
      {movers.length ? (
        <CoinList
          coins={movers}
          label={isGainers ? 'Top gainers' : 'Top losers'}
        />
      ) : (
        <EmptyState
          title={
            isGainers
              ? 'No coins are up in the last 24h'
              : 'No coins are down in the last 24h'
          }
          className="py-6"
        />
      )}
    </Section>
  );
}

export const GainersCard = () => <MoversCard kind="gainers" />;

export const LosersCard = () => <MoversCard kind="losers" />;

export async function MarketSummary() {
  await connection();
  const { totalMarketCapUsd, marketCapChange24h: change } =
    await getGlobalMarket();
  if (!isFiniteNumber(totalMarketCapUsd)) {
    return 'Live prices, market caps, trading volume and 7-day trends from CoinGecko.';
  }
  const trend =
    change === null
      ? ''
      : Math.abs(change) < 0.005
        ? ', unchanged over the last 24 hours'
        : `, ${change > 0 ? 'up' : 'down'} ${formatPercent(Math.abs(change))} over the last 24 hours`;

  return `The global crypto market cap is ${formatCompactUsd(totalMarketCapUsd)}${trend}.`;
}
