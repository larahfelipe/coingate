'use client';

import { useState } from 'react';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';

import { CandlestickChart } from '@/components/charts/candlestick-chart';
import { SegmentedControl } from '@/components/data/segmented-control';
import { ChartSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { type Candle } from '@/types';

type PoolChartProps<T extends string> = {
  network: string;
  address: string;
  pairLabel: string;
  intervals: readonly T[];
  initialInterval: T;
  initialCandles: Candle[];
};

const REFRESH_MS = 60_000;

export function PoolChart<T extends string>({
  network,
  address,
  pairLabel,
  intervals,
  initialInterval,
  initialCandles,
}: PoolChartProps<T>) {
  const [timeframe, setTimeframe] = useState<T>(initialInterval);

  const candles = useQuery({
    queryKey: ['pool-ohlcv', network, address, timeframe],
    queryFn: ({ signal }) =>
      fetchApi<Candle[]>(
        `/api/pools/${encodeURIComponent(network)}/${encodeURIComponent(address)}/ohlcv`,
        { timeframe },
        signal,
      ),
    initialData: timeframe === initialInterval ? initialCandles : undefined,
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  return (
    <section
      aria-labelledby="pool-chart"
      className="flex flex-col gap-4 rounded-xl border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="pool-chart" className="text-sm font-semibold tracking-tight">
            {`${pairLabel} price (USD)`}
          </h2>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {`${timeframe} candles · up to 500 periods`}

            {candles.isFetching && !candles.isPending && (
              <LoaderCircle
                className="size-3 animate-spin"
                aria-label="Updating chart"
              />
            )}
          </p>
        </div>

        <SegmentedControl
          label="Candle interval"
          value={timeframe}
          onChange={setTimeframe}
          options={intervals.map((id) => ({ id, label: id }))}
        />
      </div>

      {candles.isError && !candles.data ? (
        <EmptyState
          title="Chart data is unavailable"
          description="GeckoTerminal did not return candles for this interval."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void candles.refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : candles.data ? (
        candles.data.length > 1 ? (
          <CandlestickChart
            candles={candles.data}
            label={`${pairLabel} ${timeframe} candles in USD`}
            fitKey={`${timeframe}:${candles.isPlaceholderData}`}
            className={cn(
              'transition-opacity',
              candles.isPlaceholderData && 'opacity-60',
            )}
          />
        ) : (
          <EmptyState title="Not enough trading history for this interval" />
        )
      ) : (
        <ChartSkeleton className="border-0 p-0" />
      )}
    </section>
  );
}
