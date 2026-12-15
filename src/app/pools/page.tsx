import { Suspense } from 'react';

import { type Metadata } from 'next';

import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { PageHeader } from '@/components/layout/page-header';
import { Skeleton } from '@/components/ui';
import {
  NetworkNav,
  networkName,
  NetworkNavSkeleton,
} from '@/features/networks/network-nav';
import { PoolExplorerSection } from '@/features/pools/pool-explorer-section';
import { poolsHref } from '@/features/pools/pool-links';
import { parsePoolsParams } from '@/features/pools/pools-params';
import { TvlFilter } from '@/features/pools/tvl-filter';

export async function generateMetadata({
  searchParams,
}: PageProps<'/pools'>): Promise<Metadata> {
  const { network } = parsePoolsParams(await searchParams);
  if (!network) {
    return {
      title: 'Liquidity pools',
      description:
        'Compare fee tiers, TVL, volume and estimated fee APR for DEX liquidity pools, and estimate concentrated liquidity earnings from on-chain data.',
    };
  }

  try {
    const name = await networkName(network);
    if (!name) {
      return { title: 'Network not found', robots: { index: false } };
    }
    return {
      title: `${name} liquidity pools`,
      description: `Compare fee tiers, TVL, volume and estimated fee APR for DEX liquidity pools on ${name}, and estimate concentrated liquidity earnings from on-chain data.`,
    };
  } catch {
    return {
      title: 'Liquidity pools',
      description:
        'Compare fee tiers, TVL, volume and estimated fee APR for DEX liquidity pools, and estimate concentrated liquidity earnings from on-chain data.',
    };
  }
}

export default function PoolsPage({ searchParams }: PageProps<'/pools'>) {
  return (
    <>
      <PageHeader
        title="Liquidity pools"
        description="Compare fee tiers, liquidity and volume across DEX pools. Reported figures come from GeckoTerminal; estimates are marked and explained."
      />

      <div className="pb-16">
        <Suspense fallback={<PoolsSkeleton />}>
          <PoolsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function PoolsContent({
  searchParams,
}: Pick<PageProps<'/pools'>, 'searchParams'>) {
  const params = parsePoolsParams(await searchParams);
  const { network, page, tvl } = params;

  return (
    <div className="flex flex-col gap-4">
      <SectionBoundary compact title="Networks are unavailable.">
        <Suspense fallback={<NetworkNavSkeleton />}>
          <NetworkNav
            active={network}
            allLabel="Most active"
            hrefFor={(id) => poolsHref({ network: id, tvl })}
          />
        </Suspense>
      </SectionBoundary>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span aria-hidden="true">Minimum TVL</span>

        <TvlFilter network={network} active={tvl} />
      </div>

      <SectionBoundary
        key={`${network ?? 'all'}:${page}:${tvl}`}
        title="Pools are unavailable"
      >
        <Suspense
          key={`${network ?? 'all'}:${page}`}
          fallback={<TableSkeleton rows={12} />}
        >
          <PoolExplorerSection {...params} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}

function PoolsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <NetworkNavSkeleton />

      <Skeleton className="h-8 w-72" />

      <TableSkeleton rows={12} />
    </div>
  );
}
