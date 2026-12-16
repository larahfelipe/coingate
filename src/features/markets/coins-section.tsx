import { Suspense } from 'react';

import Link from 'next/link';
import { connection } from 'next/server';

import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button, Skeleton } from '@/components/ui';
import { getMarkets, isKnownCategory } from '@/server/coingecko/api';
import { UpstreamError } from '@/server/http';
import { slugParam } from '@/server/schema';

import { CategoryBar, CategoryBarSkeleton } from './category-bar';
import { CoinsTable } from './coins-table';

export const parseCategory = (value: string | string[] | undefined) => {
  const result = slugParam.safeParse(value);
  return result.success ? result.data.toLowerCase() : undefined;
};

export function CoinsSectionSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <CategoryBarSkeleton />

      <div className="flex flex-wrap items-center gap-2" aria-hidden="true">
        <Skeleton className="h-9 w-48 rounded-lg max-sm:h-10" />

        <Skeleton className="h-9 w-60 rounded-md max-sm:order-last max-sm:h-10 max-sm:w-full sm:ml-auto" />

        <Skeleton className="size-9 rounded-md max-sm:ml-auto max-sm:size-10" />
      </div>

      <TableSkeleton rows={12} />
    </div>
  );
}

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

      <SectionBoundary
        key={category ?? 'all'}
        title="Coin prices are unavailable"
      >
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
  if (category && !(await isKnownCategory(category))) return null;
  try {
    return await getMarkets({ page: 1, category });
  } catch (error) {
    if (
      category &&
      error instanceof UpstreamError &&
      (error.status === 400 || error.status === 404)
    ) {
      return null;
    }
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

  if (!initialPage) {
    return (
      <CategoryEmptyState
        title="Category not found"
        description="CoinGecko does not have a category with this identifier."
      />
    );
  }

  if (category && initialPage.coins.length === 0) {
    return (
      <CategoryEmptyState
        title="No coins in this category"
        description="CoinGecko returned no listed coins for this category."
      />
    );
  }

  return (
    <CoinsTable
      key={category ?? 'all'}
      initialPage={initialPage}
      category={category}
    />
  );
}
