'use client';

import { useState } from 'react';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';

import { AreaChart } from '@/components/charts/area-chart';
import { PercentChange } from '@/components/data/percent-change';
import { SegmentedControl } from '@/components/data/segmented-control';
import { ChartSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';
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

type CoinChartProps = {
  coinId: string;
  coinName: string;
  ranges: readonly string[];
  initialRange: string;
  initialData: CoinChartData;
};

export function CoinChart({
  coinId,
  coinName,
  ranges,
  initialRange,
  initialData,
}: CoinChartProps) {
  const [range, setRange] = useState(initialRange);
  const [metric, setMetric] = useState<Metric>('price');

  const chart = useQuery({
    queryKey: ['coin-chart', coinId, range],
    queryFn: ({ signal }) =>
      fetchApi<CoinChartData>(
        `/api/coins/${encodeURIComponent(coinId)}/chart`,
        { days: range },
        signal,
      ),
    initialData: range === initialRange ? initialData : undefined,
    placeholderData: keepPreviousData,
    refetchInterval: range === '1' ? 60_000 : false,
  });

  const series =
    metric === 'price' ? chart.data?.prices : chart.data?.marketCaps;
  const first = series?.[0]?.value;
  const last = series?.at(-1)?.value;
  const change =
    first && last !== undefined ? ((last - first) / first) * 100 : null;
  const rangeLabel = RANGE_LABELS[range]?.long ?? `last ${range} days`;

  return (
    <section
      aria-labelledby="coin-chart"
      className="flex flex-col gap-4 rounded-xl border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="coin-chart" className="text-sm font-semibold tracking-tight">
            {`${coinName} ${metric === 'price' ? 'price' : 'market cap'} chart`}
          </h2>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {change !== null && (
              <PercentChange value={change} className="font-medium" />
            )}

            {rangeLabel}

            {chart.isFetching && !chart.isPending && (
              <LoaderCircle
                className="size-3 animate-spin"
                aria-label="Updating chart"
              />
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            options={ranges.map((id) => ({
              id,
              label: RANGE_LABELS[id]?.short ?? id,
            }))}
          />
        </div>
      </div>

      {chart.isError && !chart.data ? (
        <EmptyState
          title="Chart data is unavailable"
          description="CoinGecko did not return chart data for this range."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void chart.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : series && chart.data ? (
        <AreaChart
          data={series}
          volume={chart.data.volumes}
          volumeLabel="24h volume"
          format={metric === 'price' ? 'price' : 'usd'}
          fitKey={`${metric}:${range}:${chart.isPlaceholderData}`}
          label={`${coinName} ${metric === 'price' ? 'price' : 'market cap'} in USD, ${rangeLabel}`}
          className={cn(
            'transition-opacity',
            chart.isPlaceholderData && 'opacity-60',
          )}
        />
      ) : (
        <ChartSkeleton className="border-0 p-0" />
      )}
    </section>
  );
}
