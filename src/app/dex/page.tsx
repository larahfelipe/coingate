import { Suspense } from 'react';

import { type Metadata } from 'next';

import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { PageHeader } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui';
import { dexHref, parseDexParams } from '@/features/dex/dex-params';
import { DexTabs } from '@/features/dex/dex-tabs';
import { PoolListSection } from '@/features/dex/pool-list-section';
import { NetworkNav, networkName } from '@/features/networks/network-nav';

export async function generateMetadata({
  searchParams,
}: PageProps<'/dex'>): Promise<Metadata> {
  const { network } = parseDexParams(await searchParams);
  const name = network ? await networkName(network).catch(() => null) : null;

  return {
    title: name ? `${name} DEX pools` : 'DEX pools across every chain',
    description: `Trending, new and top liquidity pools${name ? ` on ${name}` : ''} with live price, volume, liquidity and transactions from GeckoTerminal.`,
  };
}

export default function DexPage({ searchParams }: PageProps<'/dex'>) {
  return (
    <>
      <PageHeader
        title="DEX pools"
        description="Live on-chain liquidity pools across decentralized exchanges. Prices, liquidity and transactions are read from the chain by GeckoTerminal."
      />

      <div className="pb-16">
        <Suspense fallback={<DexSkeleton />}>
          <DexContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function DexContent({
  searchParams,
}: Pick<PageProps<'/dex'>, 'searchParams'>) {
  const { network, tab } = parseDexParams(await searchParams);
  const networkHref = (id?: string) =>
    id
      ? dexHref({ network: id, tab })
      : dexHref({ tab: tab === 'top' ? 'trending' : tab });

  return (
    <div className="flex flex-col gap-4">
      <SectionBoundary compact title="Networks are unavailable.">
        <Suspense fallback={<ChipsSkeleton />}>
          <NetworkNav active={network} hrefFor={networkHref} />
        </Suspense>
      </SectionBoundary>

      <DexTabs network={network} tab={tab} />

      <SectionBoundary title="Pools are unavailable">
        <Suspense
          key={`${network ?? 'all'}:${tab}`}
          fallback={<TableSkeleton rows={12} />}
        >
          <PoolListSection network={network} tab={tab} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}

function ChipsSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="h-8 w-24 shrink-0 rounded-full" />
      ))}
    </div>
  );
}

function DexSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <ChipsSkeleton />

      <Skeleton className="h-9 w-72" />

      <TableSkeleton rows={12} />
    </div>
  );
}
