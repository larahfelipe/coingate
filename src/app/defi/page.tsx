import { Suspense } from 'react';

import { type Metadata } from 'next';
import Link from 'next/link';

import { FilterChipBarSkeleton } from '@/components/data/filter-chips';
import { SectionBoundary } from '@/components/data/section-boundary';
import {
  CardSkeleton,
  ChartSkeleton,
  StatsSkeleton,
  TableSkeleton,
} from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui';
import {
  ChainNav,
  DefiOverviewSection,
  parseChainParam,
  ProtocolsSection,
  resolveChain,
} from '@/features/defi/defi-sections';

export async function generateMetadata({
  searchParams,
}: PageProps<'/defi'>): Promise<Metadata> {
  const parsed = parseChainParam((await searchParams).chain);
  const resolved = await resolveChain(parsed).catch(() => null);

  if (resolved?.status === 'unknown') {
    return { title: 'Chain not found', robots: { index: false } };
  }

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
        <Suspense fallback={<DefiSkeleton />}>
          <DefiBoundary searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function DefiBoundary({
  searchParams,
}: Pick<PageProps<'/defi'>, 'searchParams'>) {
  const parsed = parseChainParam((await searchParams).chain);
  const boundaryKey = !parsed.provided
    ? 'all'
    : parsed.value
      ? `chain:${parsed.value.toLowerCase()}`
      : 'invalid';

  return (
    <SectionBoundary key={boundaryKey} title="DeFi data is unavailable">
      <DefiContent parsed={parsed} />
    </SectionBoundary>
  );
}

async function DefiContent({
  parsed,
}: {
  parsed: ReturnType<typeof parseChainParam>;
}) {
  const resolved = await resolveChain(parsed);

  if (resolved.status === 'unknown') {
    return (
      <div className="flex flex-col gap-6">
        <ChainNav />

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
      </div>
    );
  }

  const chain = resolved.status === 'chain' ? resolved.chain.name : undefined;

  return (
    <div className="flex flex-col gap-6">
      <ChainNav active={chain} />

      <SectionBoundary
        key={`overview:${chain ?? 'all'}`}
        title="TVL overview is unavailable"
      >
        <Suspense
          key={chain ?? 'all'}
          fallback={<OverviewSkeleton showChains={!chain} />}
        >
          <DefiOverviewSection chain={chain} />
        </Suspense>
      </SectionBoundary>

      <SectionBoundary
        key={`protocols:${chain ?? 'all'}`}
        title="Protocols are unavailable"
      >
        <Suspense key={chain ?? 'all'} fallback={<TableSkeleton rows={12} />}>
          <ProtocolsSection chain={chain} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}

function OverviewSkeleton({ showChains = false }: { showChains?: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <StatsSkeleton items={4} />

      <div
        className={
          showChains
            ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]'
            : undefined
        }
      >
        <ChartSkeleton />

        {showChains && <CardSkeleton />}
      </div>
    </div>
  );
}

function DefiSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <FilterChipBarSkeleton count={10} />

      <OverviewSkeleton showChains />

      <TableSkeleton rows={10} />
    </div>
  );
}
