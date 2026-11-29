import { Suspense } from 'react';

import Link from 'next/link';
import { connection } from 'next/server';

import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button, Skeleton } from '@/components/ui';
import { getMarkets } from '@/server/coingecko/api';
import { UpstreamError } from '@/server/http';
import { slugParam } from '@/server/schema';

import { CategoryBar } from './category-bar';
import { CoinsTable } from './coins-table';

export const parseCategory = (value: string | string[] | undefined) => {
  const result = slugParam.safeParse(value);
  return result.success ? result.data : undefined;
};

export async function CoinsSection({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const category = parseCategory((await searchParams).category);

  return (
    <div className="flex flex-col gap-4">
      <SectionBoundary compact title="Categories are unavailable">
        <Suspense fallback={<CategoryBarSkeleton />}>
          <CategoryBar active={category} />
        </Suspense>
      </SectionBoundary>

      <SectionBoundary title="Coin prices are unavailable">
        <Suspense
          key={category ?? 'all'}
          fallback={<TableSkeleton rows={12} />}
        >
          <CoinsTableLoader category={category} />
        </Suspense>
      </SectionBoundary>
    </div>
  );
}

const loadInitialPage = async (category: string | undefined) => {
  try {
    return await getMarkets({ page: 1, category });
  } catch (error) {
    if (category && error instanceof UpstreamError && error.status === 404)
      return null;
    throw error;
  }
};

function CategoryEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <EmptyState
      className="rounded-xl border bg-card"
      title={title}
      description={description}
      action={
        <Button asChild variant="outline" size="sm">
          <Link href="/coins">Show all coins</Link>
        </Button>
      }
    />
  );
}

async function CoinsTableLoader({ category }: { category?: string }) {
  await connection();
  const initialPage = await loadInitialPage(category);

  if (!initialPage)
    return (
      <CategoryEmptyState
        title="Category not found"
        description="CoinGecko does not have a category with this identifier."
      />
    );

  if (category && initialPage.coins.length === 0)
    return (
      <CategoryEmptyState
        title="No coins in this category"
        description="CoinGecko returned no listed coins for this category."
      />
    );

  return (
    <CoinsTable
      key={category ?? 'all'}
      initialPage={initialPage}
      category={category}
    />
  );
}

function CategoryBarSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="h-8 w-24 shrink-0 rounded-full" />
      ))}
    </div>
  );
}
