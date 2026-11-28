import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';

import { SectionBoundary } from '@/components/data/section-boundary';
import {
  ChartSkeleton,
  StatsSkeleton,
  TableSkeleton,
} from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { PageHeader } from '@/components/layout/page-header';
import { Button, Skeleton } from '@/components/ui';
import {
  ChainNav,
  DefiOverviewSection,
  parseChain,
  ProtocolsSection,
  resolveChain,
} from '@/features/defi/defi-sections';

export async function generateMetadata({
  searchParams,
}: PageProps<'/defi'>): Promise<Metadata> {
  const chain = parseChain((await searchParams).chain);
  const resolved = await resolveChain(chain).catch(() => null);
  const name = resolved?.status === 'chain' ? resolved.chain.name : null;

  return {
    title: name
      ? `${name} DeFi TVL & protocols`
      : 'DeFi TVL by chain and protocol',
    description: `Total value locked${name ? ` on ${name}` : ' across DeFi'}, historical TVL and the largest protocols, sourced from DefiLlama.`,
  };
}

export default function DefiPage({ searchParams }: PageProps<'/defi'>) {
  return (
    <>
      <PageHeader
        title="DeFi"
        description="Total value locked across chains and protocols. TVL measures the assets deposited in DeFi smart contracts."
      />

      <div className="pb-16">
        <SectionBoundary title="DeFi data is unavailable">
          <Suspense fallback={<DefiSkeleton />}>
            <DefiContent searchParams={searchParams} />
          </Suspense>
        </SectionBoundary>
      </div>
    </>
  );
}

async function DefiContent({
  searchParams,
}: Pick<PageProps<'/defi'>, 'searchParams'>) {
  const resolved = await resolveChain(parseChain((await searchParams).chain));

  if (resolved.status === 'unknown') {
    return (
      <EmptyState
        className="rounded-xl border bg-card"
        title="Chain not found"
        description="DefiLlama does not report TVL for a chain with this name."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/defi">Show all chains</Link>
          </Button>
        }
      />
    );
  }

  const chain = resolved.status === 'chain' ? resolved.chain.name : undefined;

  return (
    <div className="flex flex-col gap-6">
      <ChainNav active={chain} />

      <SectionBoundary title="TVL overview is unavailable">
        <Suspense key={chain ?? 'all'} fallback={<OverviewSkeleton />}>
          <DefiOverviewSection chain={chain} />
        </Suspense>
      </SectionBoundary>

      <SectionBoundary title="Protocols are unavailable">
        <Suspense key={chain ?? 'all'} fallback={<TableSkeleton rows={12} />}>
          <ProtocolsSection chain={chain} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <StatsSkeleton items={4} />

      <ChartSkeleton />
    </div>
  );
}

function DefiSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>

      <OverviewSkeleton />
    </div>
  );
}
