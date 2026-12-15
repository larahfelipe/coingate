import { Suspense } from 'react';

import { type Metadata } from 'next';
import { connection } from 'next/server';

import { z } from 'zod';

import { Pager, PastLastPage } from '@/components/data/pager';
import { Section } from '@/components/data/section';
import { SectionBoundary } from '@/components/data/section-boundary';
import { TableSkeleton } from '@/components/data/skeletons';
import { PageHeader } from '@/components/layout/page-header';
import { ExchangesTable } from '@/features/exchanges/exchanges-table';
import { formatUsd } from '@/lib/format';
import { getBtcUsdRate, getExchanges } from '@/server/coingecko/api';

const TITLE = 'Crypto exchanges ranked by trust score';
const DESCRIPTION =
  'Centralized and decentralized exchanges ranked by CoinGecko trust score, with 24h trading volume.';
const PAGE_SIZE = 100;
const MAX_PAGE = 20;

const pageSchema = z.coerce.number().int().min(1).catch(1);

export async function generateMetadata({
  searchParams,
}: PageProps<'/exchanges'>): Promise<Metadata> {
  const page = pageSchema.parse((await searchParams).page);
  if (page > MAX_PAGE) {
    return { title: 'No more exchanges', robots: { index: false } };
  }
  return {
    title: page > 1 ? `${TITLE} — Page ${page}` : TITLE,
    description: DESCRIPTION,
  };
}

export default function ExchangesPage({
  searchParams,
}: PageProps<'/exchanges'>) {
  return (
    <>
      <PageHeader
        title="Crypto exchanges"
        description="Ranked by CoinGecko trust score, which weighs liquidity, scale of operations, API coverage, cybersecurity and other factors."
      />

      <div className="pb-16">
        <Suspense fallback={<TableSkeleton rows={14} />}>
          <ExchangesContent searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function ExchangesContent({
  searchParams,
}: Pick<PageProps<'/exchanges'>, 'searchParams'>) {
  const page = pageSchema.parse((await searchParams).page);

  if (page > MAX_PAGE) {
    return (
      <PastLastPage title="No more exchanges" firstPageHref="/exchanges" />
    );
  }

  return (
    <SectionBoundary key={page} title="Exchanges are unavailable">
      <Suspense key={page} fallback={<TableSkeleton rows={14} />}>
        <ExchangesSection page={page} />
      </Suspense>
    </SectionBoundary>
  );
}

async function ExchangesSection({ page }: { page: number }) {
  await connection();
  const [exchanges, btcUsd] = await Promise.all([
    getExchanges(page, PAGE_SIZE),
    getBtcUsdRate().catch(() => null),
  ]);

  if (!exchanges.length && page > 1) {
    return (
      <PastLastPage title="No more exchanges" firstPageHref="/exchanges" />
    );
  }

  const first = (page - 1) * PAGE_SIZE + 1;
  const title = exchanges.length
    ? `Exchanges ${first}–${first + exchanges.length - 1}`
    : 'Exchanges';

  return (
    <div className="flex flex-col gap-4">
      <Section
        title={title}
        description={
          btcUsd
            ? `Volumes are reported in BTC. USD estimates use the current BTC price of ${formatUsd(btcUsd)}.`
            : 'Volumes are reported in BTC.'
        }
        source={{
          name: 'CoinGecko',
          href: 'https://www.coingecko.com/en/exchanges',
        }}
        contentClassName="p-0 pt-3"
      >
        <ExchangesTable key={page} exchanges={exchanges} btcUsd={btcUsd} />
      </Section>

      <Pager
        page={page}
        hasNext={exchanges.length === PAGE_SIZE && page < MAX_PAGE}
        href={(next) => (next === 1 ? '/exchanges' : `/exchanges?page=${next}`)}
        label="Exchanges pages"
      />
    </div>
  );
}
