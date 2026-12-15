import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ChartCandlestick } from 'lucide-react';

import { RateLimitedState } from '@/components/data/rate-limited-state';
import { SectionBoundary } from '@/components/data/section-boundary';
import { CalculatorSkeleton, StatsSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/ui';
import { loadPool } from '@/features/dex/pool/load-pool';
import { PoolHero } from '@/features/dex/pool/pool-hero';
import { PoolTokens } from '@/features/dex/pool/pool-tokens';
import { RangeCalculatorSection } from '@/features/pools/calculator/range-calculator-section';
import { poolsHref } from '@/features/pools/pool-links';
import { PoolYieldSection } from '@/features/pools/pool/pool-yield-section';
import { dexPoolHref } from '@/lib/routes';

export async function generateMetadata({
  params,
}: PageProps<'/pools/[network]/[address]'>): Promise<Metadata> {
  const result = await loadPool(params);
  if (result.status === 'rate-limited') {
    return { title: 'Pool data is rate limited', robots: { index: false } };
  }
  if (result.status === 'not-found') return { title: 'Pool not found' };

  const { pool } = result;
  const pair = `${pool.baseToken.symbol}/${pool.quoteToken.symbol}`;
  return {
    title: `${pair} liquidity pool — fees and estimated APR`,
    description: `Fee tier, TVL, volume and estimated fee APR for the ${pair} pool on ${pool.dex.name || pool.network.name}, with a concentrated liquidity range calculator where on-chain data allows.`,
  };
}

export default async function LiquidityPoolPage({
  params,
}: PageProps<'/pools/[network]/[address]'>) {
  const result = await loadPool(params);
  if (result.status === 'not-found') notFound();
  if (result.status === 'rate-limited') {
    return (
      <RateLimitedState
        source="GeckoTerminal"
        noun="pool"
        backHref="/pools"
        backLabel="Back to pools"
      />
    );
  }

  const { pool } = result;

  return (
    <div className="flex flex-col gap-6 pt-6 pb-16">
      <Breadcrumbs
        items={[
          { label: 'Pools', href: '/pools' },
          {
            label: pool.network.name,
            href: poolsHref({ network: pool.network.id }),
          },
          { label: pool.name },
        ]}
      />

      <PoolHero
        pool={pool}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={dexPoolHref(pool.network.id, pool.address)}>
              <ChartCandlestick aria-hidden="true" />
              Chart and trades
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <SectionBoundary title="Fee figures are unavailable">
          <Suspense fallback={<StatsSkeleton items={8} />}>
            <PoolYieldSection pool={pool} />
          </Suspense>
        </SectionBoundary>

        <PoolTokens pool={pool} />
      </div>

      <SectionBoundary title="The range calculator is unavailable">
        <Suspense fallback={<CalculatorSkeleton />}>
          <RangeCalculatorSection pool={pool} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}
