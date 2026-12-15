import { cache, Suspense } from 'react';

import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import { RateLimitedState } from '@/components/data/rate-limited-state';
import { SectionBoundary } from '@/components/data/section-boundary';
import {
  CardSkeleton,
  ChartSkeleton,
  TableSkeleton,
} from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { CoinAbout } from '@/features/coin/coin-about';
import { CoinCommunity } from '@/features/coin/coin-community';
import { CoinContracts } from '@/features/coin/coin-contracts';
import { CoinHero } from '@/features/coin/coin-hero';
import { CoinLinks } from '@/features/coin/coin-links';
import {
  CoinExtremes,
  CoinPerformance,
} from '@/features/coin/coin-performance';
import {
  CoinChartSection,
  CoinMarketsSection,
  CoinPoolsSection,
} from '@/features/coin/coin-sections';
import { CoinStats } from '@/features/coin/coin-stats';
import { getCoin } from '@/server/coingecko/api';
import { isRateLimited } from '@/server/http';
import { slugParam } from '@/server/schema';
import { type CoinDetail } from '@/types';

type CoinLoadResult =
  | { status: 'found'; coin: CoinDetail }
  | { status: 'not-found' }
  | { status: 'rate-limited' };

const loadCoin = cache(async (idParam: string): Promise<CoinLoadResult> => {
  const id = slugParam.safeParse(idParam);
  if (!id.success) return { status: 'not-found' };

  try {
    const coin = await getCoin(id.data);
    return coin ? { status: 'found', coin } : { status: 'not-found' };
  } catch (error) {
    if (isRateLimited(error)) return { status: 'rate-limited' };
    throw error;
  }
});

export async function generateMetadata({
  params,
}: PageProps<'/coins/[id]'>): Promise<Metadata> {
  const result = await loadCoin((await params).id);
  if (result.status === 'not-found') return { title: 'Coin not found' };
  if (result.status === 'rate-limited') {
    return { title: 'Coin temporarily unavailable', robots: { index: false } };
  }

  const { coin } = result;
  return {
    title: `${coin.name} (${coin.symbol}) price, market cap & chart`,
    description: `${coin.name} (${coin.symbol}) live price, market cap, trading volume, supply, exchange markets and on-chain liquidity.`,
    openGraph: coin.image ? { images: [coin.image] } : undefined,
  };
}

export default async function CoinPage({ params }: PageProps<'/coins/[id]'>) {
  const result = await loadCoin((await params).id);
  if (result.status === 'not-found') notFound();
  if (result.status === 'rate-limited') {
    return (
      <RateLimitedState
        source="CoinGecko"
        noun="coin"
        backHref="/coins"
        backLabel="Back to markets"
      />
    );
  }

  const { coin } = result;

  return (
    <div className="flex flex-col gap-6 pt-6 pb-16">
      <Breadcrumbs
        items={[{ label: 'Coins', href: '/coins' }, { label: coin.name }]}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-1">
          <CoinHero coin={coin} />

          <CoinStats coin={coin} />
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SectionBoundary title="The price chart is unavailable">
            <Suspense fallback={<ChartSkeleton />}>
              <CoinChartSection coin={coin} />
            </Suspense>
          </SectionBoundary>

          <CoinPerformance coin={coin} />

          <CoinExtremes coin={coin} />

          <SectionBoundary title="Exchange markets are unavailable">
            <Suspense fallback={<TableSkeleton rows={8} />}>
              <CoinMarketsSection coin={coin} />
            </Suspense>
          </SectionBoundary>

          {coin.platforms.length > 0 && (
            <SectionBoundary title="On-chain pools are unavailable">
              <Suspense fallback={<TableSkeleton rows={6} />}>
                <CoinPoolsSection coin={coin} />
              </Suspense>
            </SectionBoundary>
          )}

          <CoinAbout coin={coin} />
        </div>

        <aside
          aria-label={`${coin.name} links and details`}
          className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2"
        >
          <CoinLinks coin={coin} />

          {coin.platforms.length > 0 && (
            <SectionBoundary title="Contracts are unavailable">
              <Suspense fallback={<CardSkeleton />}>
                <CoinContracts coin={coin} />
              </Suspense>
            </SectionBoundary>
          )}

          <CoinCommunity coin={coin} />
        </aside>
      </div>
    </div>
  );
}
