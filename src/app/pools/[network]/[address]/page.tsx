import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ChartCandlestick } from 'lucide-react';

import { SectionBoundary } from '@/components/data/section-boundary';
import { ChartSkeleton, StatsSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import { Button } from '@/components/ui';
import { PoolHero, PoolTokens } from '@/features/dex/pool/pool-overview';
import { RangeCalculatorSection } from '@/features/pools/calculator/range-calculator-section';
import { poolsHref } from '@/features/pools/pool-links';
import { PoolYieldSection } from '@/features/pools/pool/pool-yield-section';
import { getPool } from '@/server/geckoterminal/api';
import { addressParam, slugParam } from '@/server/schema';

type Params = PageProps<'/pools/[network]/[address]'>['params'];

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
}: PageProps<'/pools/[network]/[address]'>): Promise<Metadata> {
  const pool = await loadPool(params);
  if (!pool) return { title: 'Pool not found' };

  const pair = `${pool.baseToken.symbol}/${pool.quoteToken.symbol}`;
  return {
    title: `${pair} liquidity pool — fees, APR & range calculator`,
    description: `Fee tier, TVL, volume and estimated fee APR for the ${pair} pool on ${pool.dex.name || pool.network.name}, with a concentrated liquidity range calculator where on-chain data allows.`,
  };
}

export default async function LiquidityPoolPage({
  params,
}: PageProps<'/pools/[network]/[address]'>) {
  const pool = await loadPool(params);
  if (!pool) notFound();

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
            <Link href={`/dex/${pool.network.id}/${pool.address}`}>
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
        <Suspense fallback={<ChartSkeleton />}>
          <RangeCalculatorSection pool={pool} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}
