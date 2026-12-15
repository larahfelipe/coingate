import { cache, Suspense } from 'react';

import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ExpandableText } from '@/components/data/expandable-text';
import { RateLimitedState } from '@/components/data/rate-limited-state';
import { Section } from '@/components/data/section';
import { SectionBoundary } from '@/components/data/section-boundary';
import { ChartSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import {
  ExchangeHero,
  ExchangeMarkets,
  ExchangeNotice,
  ExchangeStats,
  ExchangeVolumeSection,
} from '@/features/exchanges/exchange-sections';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';
import { getExchange } from '@/server/coingecko/api';
import { isRateLimited } from '@/server/http';
import { slugParam } from '@/server/schema';
import { type ExchangeDetail } from '@/types';

type ExchangeLoadResult =
  | { status: 'found'; exchange: ExchangeDetail }
  | { status: 'not-found' }
  | { status: 'rate-limited' };

const loadExchange = cache(
  async (idParam: string): Promise<ExchangeLoadResult> => {
    const id = slugParam.safeParse(idParam);
    if (!id.success) return { status: 'not-found' };

    try {
      const exchange = await getExchange(id.data);
      return exchange ? { status: 'found', exchange } : { status: 'not-found' };
    } catch (error) {
      if (isRateLimited(error)) return { status: 'rate-limited' };
      throw error;
    }
  },
);

export async function generateMetadata({
  params,
}: PageProps<'/exchanges/[id]'>): Promise<Metadata> {
  const result = await loadExchange((await params).id);
  if (result.status === 'not-found') return { title: 'Exchange not found' };
  if (result.status === 'rate-limited') {
    return {
      title: 'Exchange temporarily unavailable',
      robots: { index: false },
    };
  }

  const { exchange } = result;
  return {
    title: `${exchange.name} volume, markets & trust score`,
    description: `${exchange.name} trading volume, CoinGecko trust score and most active trading pairs.`,
    openGraph: exchange.image ? { images: [exchange.image] } : undefined,
  };
}

export default async function ExchangePage({
  params,
}: PageProps<'/exchanges/[id]'>) {
  const result = await loadExchange((await params).id);
  if (result.status === 'not-found') notFound();
  if (result.status === 'rate-limited') {
    return (
      <RateLimitedState
        source="CoinGecko"
        noun="exchange"
        backHref="/exchanges"
        backLabel="Back to exchanges"
      />
    );
  }

  const { exchange } = result;

  return (
    <div className="flex flex-col gap-6 pt-6 pb-16">
      <Breadcrumbs
        items={[
          { label: 'Exchanges', href: '/exchanges' },
          { label: exchange.name },
        ]}
      />

      <ExchangeHero exchange={exchange} />

      <ExchangeNotice exchange={exchange} />

      <ExchangeStats exchange={exchange} />

      <div
        className={cn(
          'grid gap-6',
          exchange.description &&
            'xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:items-start',
        )}
      >
        <SectionBoundary title="Volume history is unavailable">
          <Suspense fallback={<ChartSkeleton />}>
            <ExchangeVolumeSection exchange={exchange} />
          </Suspense>
        </SectionBoundary>

        {exchange.description && (
          <Section
            title={`About ${exchange.name}`}
            source={{
              name: 'CoinGecko',
              href: SOURCES.CoinGecko.exchange(exchange.id),
            }}
          >
            <ExpandableText text={exchange.description} />
          </Section>
        )}
      </div>

      <ExchangeMarkets exchange={exchange} />
    </div>
  );
}
