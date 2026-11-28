import { Suspense } from 'react';

import { type Metadata } from 'next';
import { connection } from 'next/server';

import { ExternalLink } from '@/components/data/external-link';
import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { PageHeader } from '@/components/layout/page-header';
import { CategoriesTable } from '@/features/categories/categories-table';
import { getCategories } from '@/server/coingecko/api';

export const metadata: Metadata = {
  title: 'Crypto categories by market cap',
  description:
    'Market capitalization, 24h change and trading volume for every crypto sector tracked by CoinGecko.',
};

export default function CategoriesPage() {
  return (
    <>
      <PageHeader
        title="Crypto categories"
        description="Compare sectors by market capitalization and 24h performance. Select a category to see its coins."
      />

      <div className="pb-16">
        <SectionBoundary title="Categories are unavailable">
          <Suspense fallback={<TableSkeleton rows={14} />}>
            <CategoriesSection />
          </Suspense>
        </SectionBoundary>
      </div>
    </>
  );
}

async function CategoriesSection() {
  await connection();
  const categories = await getCategories();

  return (
    <div className="flex flex-col gap-3">
      <CategoriesTable categories={categories} />

      <p className="text-xs text-muted-foreground">
        {`${categories.length.toLocaleString('en-US')} categories. Coins can belong to several categories, so sector market caps overlap. Source: `}

        <ExternalLink href="https://www.coingecko.com/en/categories">
          CoinGecko
        </ExternalLink>
      </p>
    </div>
  );
}
