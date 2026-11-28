import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ChevronRight } from 'lucide-react';

import { SectionBoundary } from '@/components/data/section-boundary';
import {
  CardSkeleton,
  ChartSkeleton,
  TableSkeleton,
} from '@/components/data/skeletons';
import { CoinAbout } from '@/features/coin/coin-about';
import { CoinHero } from '@/features/coin/coin-hero';
import {
  CoinCommunity,
  CoinContracts,
  CoinLinks,
} from '@/features/coin/coin-links';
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
import { slugParam } from '@/server/schema';

const loadCoin = async (params: PageProps<'/coins/[id]'>['params']) => {
  const id = slugParam.safeParse((await params).id);
  return id.success ? getCoin(id.data) : null;
};

export async function generateMetadata({
  params,
}: PageProps<'/coins/[id]'>): Promise<Metadata> {
  const coin = await loadCoin(params);
  if (!coin) return { title: 'Coin not found' };

  return {
    title: `${coin.name} (${coin.symbol}) price, market cap & chart`,
    description: `${coin.name} (${coin.symbol}) live price, market cap, trading volume, supply, exchange markets and on-chain liquidity.`,
    openGraph: coin.image ? { images: [coin.image] } : undefined,
  };
}

export default async function CoinPage({ params }: PageProps<'/coins/[id]'>) {
  const coin = await loadCoin(params);
  if (!coin) notFound();

  return (
    <div className="flex flex-col gap-6 pt-6 pb-16">
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <li>
            <Link href="/coins" className="hover:text-foreground">
              Coins
            </Link>
          </li>

          <li aria-hidden="true">
            <ChevronRight className="size-3" />
          </li>

          <li
            aria-current="page"
            className="truncate font-medium text-foreground"
          >
            {coin.name}
          </li>
        </ol>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="lg:col-start-1 lg:row-start-1">
          <CoinHero coin={coin} />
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
          aria-label={`${coin.name} details`}
          className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2"
        >
          <CoinStats coin={coin} />

          <CoinLinks coin={coin} />

          <SectionBoundary title="Contracts are unavailable">
            <Suspense fallback={<CardSkeleton />}>
              <CoinContracts coin={coin} />
            </Suspense>
          </SectionBoundary>

          <CoinCommunity coin={coin} />
        </aside>
      </div>
    </div>
  );
}
