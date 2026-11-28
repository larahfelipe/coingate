import { Suspense } from 'react';

import { type Metadata } from 'next';

import { SectionBoundary } from '@/components/data/section-boundary';
import { CardSkeleton, TableSkeleton } from '@/components/data/skeletons';
import { PageHeader } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui';
import { categoryName } from '@/features/markets/category-bar';
import { CoinsSection, parseCategory } from '@/features/markets/coins-section';
import {
  GainersCard,
  LosersCard,
  MarketOverviewCard,
  MarketSummary,
  TrendingCard,
} from '@/features/markets/market-highlights';

const TITLE = 'Cryptocurrency prices by market cap';
const DESCRIPTION =
  'Live prices, market caps, trading volume and 7-day trends for thousands of crypto assets, sourced from CoinGecko.';

export async function generateMetadata({
  searchParams,
}: PageProps<'/coins'>): Promise<Metadata> {
  const category = parseCategory((await searchParams).category);
  const name = category ? await categoryName(category).catch(() => null) : null;

  return name
    ? {
        title: `${name} coins by market cap`,
        description: `Live prices and market data for ${name} coins.`,
      }
    : { title: TITLE, description: DESCRIPTION };
}

const HIGHLIGHTS = [
  {
    key: 'overview',
    title: 'Market overview is unavailable',
    Component: MarketOverviewCard,
  },
  {
    key: 'trending',
    title: 'Trending coins are unavailable',
    Component: TrendingCard,
  },
  {
    key: 'gainers',
    title: 'Top gainers are unavailable',
    Component: GainersCard,
  },
  { key: 'losers', title: 'Top losers are unavailable', Component: LosersCard },
];

export default function CoinsPage({ searchParams }: PageProps<'/coins'>) {
  return (
    <>
      <PageHeader
        title={TITLE}
        description={
          <SectionBoundary compact title="Global market data is unavailable.">
            <Suspense fallback={<Skeleton className="h-5 w-full max-w-md" />}>
              <MarketSummary />
            </Suspense>
          </SectionBoundary>
        }
      />

      <div className="flex flex-col gap-8 pb-16">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {HIGHLIGHTS.map(({ key, title, Component }) => (
            <SectionBoundary key={key} title={title}>
              <Suspense fallback={<CardSkeleton />}>
                <Component />
              </Suspense>
            </SectionBoundary>
          ))}
        </div>

        <Suspense fallback={<TableSkeleton rows={12} />}>
          <CoinsSection searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
