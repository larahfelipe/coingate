import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Calculator } from 'lucide-react';

import { RateLimitedState } from '@/components/data/rate-limited-state';
import { SectionBoundary } from '@/components/data/section-boundary';
import { ChartSkeleton, TableSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/ui';
import { dexHref } from '@/features/dex/dex-params';
import { loadPool } from '@/features/dex/pool/load-pool';
import { PoolActivity } from '@/features/dex/pool/pool-activity';
import { PoolHero } from '@/features/dex/pool/pool-hero';
import {
  PoolChartSection,
  PoolTradesSection,
} from '@/features/dex/pool/pool-sections';
import { PoolStats } from '@/features/dex/pool/pool-stats';
import { PoolTokens } from '@/features/dex/pool/pool-tokens';
import { lpPoolHref } from '@/features/pools/pool-links';

export async function generateMetadata({
  params,
}: PageProps<'/dex/[network]/[address]'>): Promise<Metadata> {
  const result = await loadPool(params);
  if (result.status === 'rate-limited') {
    return { title: 'Pool data is rate limited', robots: { index: false } };
  }
  if (result.status === 'not-found') return { title: 'Pool not found' };

  const { pool } = result;
  const pair = `${pool.baseToken.symbol}/${pool.quoteToken.symbol}`;
  return {
    title: `${pair} on ${pool.dex.name || pool.network.name} — price, chart & liquidity`,
    description: `Live ${pair} pool on ${pool.network.name}: price chart, liquidity, volume, transactions and latest trades from GeckoTerminal.`,
  };
}

export default async function PoolPage({
  params,
}: PageProps<'/dex/[network]/[address]'>) {
  const result = await loadPool(params);
  if (result.status === 'not-found') notFound();
  if (result.status === 'rate-limited') {
    return (
      <RateLimitedState
        source="GeckoTerminal"
        noun="pool"
        backHref="/dex"
        backLabel="Back to DEX pools"
      />
    );
  }

  const { pool } = result;

  return (
    <div className="flex flex-col gap-6 pt-6 pb-16">
      <Breadcrumbs
        items={[
          { label: 'DEX', href: '/dex' },
          {
            label: pool.network.name,
            href: dexHref({ network: pool.network.id }),
          },
          { label: pool.name },
        ]}
      />

      <PoolHero
        pool={pool}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={lpPoolHref(pool.network.id, pool.address)}>
              <Calculator aria-hidden="true" />
              LP fees and estimates
            </Link>
          </Button>
        }
      />

      <PoolStats pool={pool} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <SectionBoundary title="The price chart is unavailable">
          <Suspense fallback={<ChartSkeleton />}>
            <PoolChartSection pool={pool} />
          </Suspense>
        </SectionBoundary>

        <div className="grid min-w-0 gap-6 md:grid-cols-2 xl:flex xl:flex-col">
          <PoolActivity pool={pool} />

          <PoolTokens pool={pool} />
        </div>
      </div>

      <SectionBoundary title="Trades are unavailable">
        <Suspense fallback={<TableSkeleton rows={10} />}>
          <PoolTradesSection pool={pool} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}
