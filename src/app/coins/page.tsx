import { Suspense } from 'react';

import { type Metadata } from 'next';

import { SectionBoundary } from '@/components/data/section-boundary';
import { CardSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { PageHeader } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui';
import { categoryName } from '@/features/markets/category-bar';
import {
  CoinsSection,
  CoinsSectionSkeleton,
  parseCategory,
} from '@/features/markets/coins-section';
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
  if (!category) return { title: TITLE, description: DESCRIPTION };

  try {
    const name = await categoryName(category);
    if (!name) {
      return {
        title: 'Category not found',
        robots: { index: false },
      };
    }
    return {
      title: `${name} coins by market cap`,
      description: `Live prices and market data for ${name} coins.`,
    };
  } catch {
    return { title: TITLE, description: DESCRIPTION };
  }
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

async function CoinsHeaderAndHighlights({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const category = parseCategory((await searchParams).category);

  if (category) {
    const name = await categoryName(category).catch(() => null);
    return (
      <div className="flex flex-col gap-2 pt-6 pb-4">
        <Breadcrumbs
          items={[
            { label: 'Coins', href: '/coins' },
            { label: name ?? category },
          ]}
        />

        <PageHeader
          className="pt-2 pb-2"
          title={name ? `${name} coins` : TITLE}
          description={
            name
              ? `Live prices, market caps and trading volume for ${name} coins, sourced from CoinGecko.`
              : DESCRIPTION
          }
        />
      </div>
    );
  }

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

      <div className="mb-8 grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {HIGHLIGHTS.map(({ key, title, Component }) => (
          <SectionBoundary key={key} title={title}>
            <Suspense fallback={<CardSkeleton />}>
              <Component />
            </Suspense>
          </SectionBoundary>
        ))}
      </div>
    </>
  );
}

export default function CoinsPage({ searchParams }: PageProps<'/coins'>) {
  return (
    <div className="flex flex-col pb-16">
      <Suspense
        fallback={
          <PageHeader
            title={TITLE}
            description={<Skeleton className="h-5 w-full max-w-md" />}
          />
        }
      >
        <CoinsHeaderAndHighlights searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={<CoinsSectionSkeleton />}>
        <CoinsSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
