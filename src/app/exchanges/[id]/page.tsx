import { Suspense } from 'react';

import { type Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ExpandableText } from '@/components/data/expandable-text';
import { Section } from '@/components/data/section';
import { SectionBoundary } from '@/components/data/section-boundary';
import { ChartSkeleton, StatsSkeleton } from '@/components/data/skeletons';
import { Breadcrumbs } from '@/components/layout/breadcrumbs';
import {
  ExchangeHero,
  ExchangeMarkets,
  ExchangeNotice,
  ExchangeStats,
  ExchangeVolumeSection,
} from '@/features/exchanges/exchange-sections';
import { SOURCES } from '@/lib/site';
import { getExchange } from '@/server/coingecko/api';
import { slugParam } from '@/server/schema';

const loadExchange = async (params: PageProps<'/exchanges/[id]'>['params']) => {
  const id = slugParam.safeParse((await params).id);
  return id.success ? getExchange(id.data) : null;
};

export async function generateMetadata({
  params,
}: PageProps<'/exchanges/[id]'>): Promise<Metadata> {
  const exchange = await loadExchange(params);
  if (!exchange) return { title: 'Exchange not found' };

  return {
    title: `${exchange.name} volume, markets & trust score`,
    description: `${exchange.name} trading volume, CoinGecko trust score and most active trading pairs.`,
  };
}

export default async function ExchangePage({
  params,
}: PageProps<'/exchanges/[id]'>) {
  const exchange = await loadExchange(params);
  if (!exchange) notFound();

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

      <SectionBoundary title="Exchange statistics are unavailable">
        <Suspense fallback={<StatsSkeleton items={4} />}>
          <ExchangeStats exchange={exchange} />
        </Suspense>
      </SectionBoundary>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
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
