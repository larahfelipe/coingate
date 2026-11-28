import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Calculator } from 'lucide-react';

import { SectionBoundary } from '@/components/data/section-boundary';
import { ChartSkeleton, TableSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/ui';
import { dexHref } from '@/features/dex/dex-params';
import {
  PoolActivity,
  PoolHero,
  PoolStats,
  PoolTokens,
} from '@/features/dex/pool/pool-overview';
import {
  PoolChartSection,
  PoolTradesSection,
} from '@/features/dex/pool/pool-sections';
import { lpPoolHref } from '@/features/pools/pool-links';
import { getPool } from '@/server/geckoterminal/api';
import { addressParam, slugParam } from '@/server/schema';

type Params = PageProps<'/dex/[network]/[address]'>['params'];

const loadPool = async (params: Params) => {
  const { network, address } = await params;
  const parsedNetwork = slugParam.safeParse(network);
  const parsedAddress = addressParam.safeParse(address);
  return parsedNetwork.success && parsedAddress.success
    ? getPool(parsedNetwork.data, parsedAddress.data)
    : null;
};

export async function generateMetadata({
  params,
}: PageProps<'/dex/[network]/[address]'>): Promise<Metadata> {
  const pool = await loadPool(params);
  if (!pool) return { title: 'Pool not found' };

  const pair = `${pool.baseToken.symbol}/${pool.quoteToken.symbol}`;
  return {
    title: `${pair} on ${pool.dex.name || pool.network.name} — price, chart & liquidity`,
    description: `Live ${pair} pool on ${pool.network.name}: price chart, liquidity, volume, transactions and latest trades from GeckoTerminal.`,
  };
}

export default async function PoolPage({
  params,
}: PageProps<'/dex/[network]/[address]'>) {
  const pool = await loadPool(params);
  if (!pool) notFound();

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
              Fees and LP calculator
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

        <div className="flex min-w-0 flex-col gap-6">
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
