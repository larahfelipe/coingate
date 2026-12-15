import { Suspense } from 'react';

import { type Metadata } from 'next';

import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { PageHeader } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui';
import { dexHref, parseDexParams } from '@/features/dex/dex-params';
import { DexTabs } from '@/features/dex/dex-tabs';
import { PoolListSection } from '@/features/dex/pool-list-section';
import {
  NetworkNav,
  networkName,
  NetworkNavSkeleton,
} from '@/features/networks/network-nav';

export async function generateMetadata({
  searchParams,
}: PageProps<'/dex'>): Promise<Metadata> {
  const { network } = parseDexParams(await searchParams);
  if (!network) {
    return {
      title: 'DEX pools across every chain',
      description:
        'Trending, new and top liquidity pools with live price, volume, liquidity and transactions from GeckoTerminal.',
    };
  }

  try {
    const name = await networkName(network);
    if (!name) {
      return { title: 'Network not found', robots: { index: false } };
    }
    return {
      title: `${name} DEX pools`,
      description: `Trending, new and top liquidity pools on ${name} with live price, volume, liquidity and transactions from GeckoTerminal.`,
    };
  } catch {
    return {
      title: 'DEX pools across every chain',
      description:
        'Trending, new and top liquidity pools with live price, volume, liquidity and transactions from GeckoTerminal.',
    };
  }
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
        <Suspense fallback={<NetworkNavSkeleton />}>
          <NetworkNav active={network} hrefFor={networkHref} />
        </Suspense>
      </SectionBoundary>

      <DexTabs network={network} tab={tab} />

      <SectionBoundary
        key={`${network ?? 'all'}:${tab}`}
        title="Pools are unavailable"
      >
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

function DexSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <NetworkNavSkeleton />

      <Skeleton className="h-9 w-72" />

      <TableSkeleton rows={12} />
    </div>
  );
}
