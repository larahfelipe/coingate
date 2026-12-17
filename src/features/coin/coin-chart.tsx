'use client';

import { useMemo, useState } from 'react';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LoaderCircle, RotateCw } from 'lucide-react';

import { AreaChart } from '@/components/charts/area-chart';
import { PercentChange } from '@/components/data/percent-change';
import { Section } from '@/components/data/section';
import { SegmentedControl } from '@/components/data/segmented-control';
import { ChartSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';
import { type CoinChart as CoinChartData } from '@/types';

const RANGE_LABELS: Record<string, { short: string; long: string }> = {
  '1': { short: '24h', long: 'last 24 hours' },
  '7': { short: '7d', long: 'last 7 days' },
  '30': { short: '1M', long: 'last 30 days' },
  '90': { short: '3M', long: 'last 90 days' },
  '365': { short: '1Y', long: 'last year' },
  max: { short: 'Max', long: 'all time' },
};

const METRICS = [
  { id: 'price', label: 'Price' },
  { id: 'marketCap', label: 'Market cap' },
] as const;

type Metric = (typeof METRICS)[number]['id'];

type ChartSnapshot = {
  range: string;
  data: CoinChartData;
};

type CoinChartProps = {
  coinId: string;
  coinName: string;
  ranges: readonly string[];
  initialRange: string;
  initialData: CoinChartData;
  initialFetchedAt: number;
};

export function CoinChart({
  coinId,
  coinName,
  ranges,
  initialRange,
  initialData,
  initialFetchedAt,
}: CoinChartProps) {
  const [range, setRange] = useState(initialRange);
  const [metric, setMetric] = useState<Metric>('price');

  const rangeOptions = useMemo(
    () =>
      ranges.map((id) => ({
        id,
        label: RANGE_LABELS[id]?.short ?? id,
      })),
    [ranges],
  );

  const chart = useQuery({
    queryKey: ['coin-chart', coinId, range],
    queryFn: async ({ signal }): Promise<ChartSnapshot> => ({
      range,
      data: await fetchApi<CoinChartData>(
        `/api/coins/${encodeURIComponent(coinId)}/chart`,
        { days: range },
        signal,
      ),
    }),
    initialData:
      range === initialRange
        ? { range: initialRange, data: initialData }
        : undefined,
    initialDataUpdatedAt: range === initialRange ? initialFetchedAt : undefined,
    placeholderData: keepPreviousData,
    staleTime: range === '1' ? 120_000 : 10 * 60_000,
    refetchInterval: (state) =>
      range === '1' && state.state.status !== 'error' ? 120_000 : false,
  });

  const snapshot = chart.data;
  const displayedRange = snapshot?.range ?? range;
  const series =
    metric === 'price' ? snapshot?.data.prices : snapshot?.data.marketCaps;
  const hasSeries = !!series && series.length > 1;
  const first = hasSeries ? series[0]!.value : null;
  const last = hasSeries ? series.at(-1)!.value : null;
  const change =
    first !== null && first > 0 && last !== null
      ? ((last - first) / first) * 100
      : null;
  const rangeLabel =
    RANGE_LABELS[displayedRange]?.long ?? `last ${displayedRange} days`;
  const updatedAt =
    chart.dataUpdatedAt > 0 && !chart.isError ? chart.dataUpdatedAt : null;

  return (
    <Section
      title={`${coinName} ${metric === 'price' ? 'price' : 'market cap'} chart`}
      description={
        <span className="inline-flex items-center gap-1.5">
          {change !== null && (
            <PercentChange
              value={change}
              className={cn(
                'font-medium transition-opacity',
                chart.isPlaceholderData && 'opacity-50',
              )}
            />
          )}

          <span>{rangeLabel}</span>

          {chart.isFetching && !chart.isPending && (
            <span role="status" className="inline-flex items-center">
              <LoaderCircle
                className="size-3 animate-spin"
                aria-hidden="true"
              />

              <span className="sr-only">Updating chart</span>
            </span>
          )}
        </span>
      }
      action={
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <SegmentedControl
            label="Metric"
            value={metric}
            onChange={setMetric}
            options={METRICS}
          />

          <SegmentedControl
            label="Time range"
            value={range}
            onChange={setRange}
            options={rangeOptions}
          />
        </div>
      }
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coinId) }}
      updatedAt={updatedAt}
    >
      {chart.isError && !snapshot && !chart.isFetching ? (
        <EmptyState
          role="alert"
          title="Chart data is unavailable"
          description="CoinGecko did not return chart data for this range."
          action={
            <Button
              variant="outline"
              size="sm"
              disabled={chart.isFetching}
              onClick={() => void chart.refetch()}
            >
              <RotateCw
                className={cn(chart.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              Try again
            </Button>
          }
        />
      ) : snapshot ? (
        <div className="flex flex-col gap-3">
          {chart.isError && (
            <p
              role="status"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
            >
              <span>Live chart refresh paused — showing previous data.</span>

              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                disabled={chart.isFetching}
                onClick={() => void chart.refetch()}
              >
                Retry
              </Button>
            </p>
          )}

          {hasSeries ? (
            <AreaChart
              data={series}
              volume={snapshot.data.volumes}
              volumeLabel="24h volume"
              format={metric === 'price' ? 'price' : 'usd'}
              fitKey={`${metric}:${displayedRange}`}
              label={`${coinName} ${metric === 'price' ? 'price' : 'market cap'} in USD, ${rangeLabel}`}
              className={cn(
                'transition-opacity',
                chart.isPlaceholderData && 'opacity-60',
              )}
            />
          ) : (
            <EmptyState
              title={`No ${metric === 'price' ? 'price' : 'market cap'} history for this range`}
            />
          )}
        </div>
      ) : (
        <ChartSkeleton className="border-0 p-0" />
      )}
    </Section>
  );
}
