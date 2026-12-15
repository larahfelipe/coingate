'use client';

import { useMemo, useState } from 'react';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LoaderCircle, RotateCw } from 'lucide-react';

import { CandlestickChart } from '@/components/charts/candlestick-chart';
import { Section } from '@/components/data/section';
import { SegmentedControl } from '@/components/data/segmented-control';
import { ChartSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button, Hint } from '@/components/ui';
import { fetchApi } from '@/lib/api-client';
import { SOURCES } from '@/lib/site';
import { cn } from '@/lib/utils';
import { type Candle } from '@/types';

type PoolChartProps<T extends string> = {
  network: string;
  address: string;
  pairLabel: string;
  intervals: readonly T[];
  initialInterval: T;
  initialCandles: Candle[];
  initialFetchedAt?: number;
};

const pollMsFor = (interval: string) =>
  interval === '15m' || interval === '1h' ? 60_000 : 300_000;

export function PoolChart<T extends string>({
  network,
  address,
  pairLabel,
  intervals,
  initialInterval,
  initialCandles,
  initialFetchedAt,
}: PoolChartProps<T>) {
  const [timeframe, setTimeframe] = useState<T>(initialInterval);
  const [loadedTimeframe, setLoadedTimeframe] = useState<T>(initialInterval);

  const intervalOptions = useMemo(
    () => intervals.map((id) => ({ id, label: id })),
    [intervals],
  );

  const pollMs = pollMsFor(timeframe);

  const candles = useQuery({
    queryKey: ['pool-ohlcv', network, address, timeframe],
    queryFn: ({ signal }) =>
      fetchApi<Candle[]>(
        `/api/pools/${encodeURIComponent(network)}/${encodeURIComponent(address)}/ohlcv`,
        { timeframe },
        signal,
      ),
    initialData: timeframe === initialInterval ? initialCandles : undefined,
    initialDataUpdatedAt:
      timeframe === initialInterval ? initialFetchedAt : undefined,
    placeholderData: keepPreviousData,
    staleTime: pollMs,
    refetchInterval: pollMs,
  });

  if (
    !candles.isPlaceholderData &&
    candles.data &&
    loadedTimeframe !== timeframe
  ) {
    setLoadedTimeframe(timeframe);
  }

  const displayedInterval = candles.isPlaceholderData
    ? loadedTimeframe
    : timeframe;
  const switchFailed = candles.isError && candles.isPlaceholderData;

  return (
    <Section
      title={`${pairLabel} price (USD)`}
      description={
        <span className="inline-flex items-center gap-1.5">
          <span>{`${displayedInterval} candles · up to 500 periods`}</span>

          {candles.isFetching && !candles.isPending && (
            <Hint label="Updating chart">
              <span role="status" className="inline-flex">
                <LoaderCircle
                  className="size-3 animate-spin"
                  aria-label="Updating chart"
                />
              </span>
            </Hint>
          )}
        </span>
      }
      action={
        <SegmentedControl
          label="Candle interval"
          value={timeframe}
          onChange={setTimeframe}
          options={intervalOptions}
        />
      }
      source={{
        name: 'GeckoTerminal',
        href: SOURCES.GeckoTerminal.pool(network, address),
      }}
      updatedAt={candles.dataUpdatedAt || initialFetchedAt || null}
    >
      {candles.isError && (!candles.data || switchFailed) ? (
        <EmptyState
          title="Chart data is unavailable"
          description="GeckoTerminal did not return candles for this interval."
          action={
            <Button
              variant="outline"
              size="sm"
              disabled={candles.isFetching}
              onClick={() => void candles.refetch()}
            >
              <RotateCw
                className={cn(candles.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              Try again
            </Button>
          }
        />
      ) : candles.data ? (
        <div className="flex flex-col gap-3">
          {candles.isError && (
            <p
              role="status"
              className="flex items-center gap-2 text-xs text-muted-foreground"
            >
              Live chart refresh paused — GeckoTerminal did not respond.
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                disabled={candles.isFetching}
                onClick={() => void candles.refetch()}
              >
                Retry
              </Button>
            </p>
          )}

          {candles.data.length > 1 ? (
            <CandlestickChart
              candles={candles.data}
              label={`${pairLabel} ${displayedInterval} candles in USD`}
              fitKey={displayedInterval}
              className={cn(
                'transition-opacity',
                candles.isPlaceholderData && 'opacity-60',
              )}
            />
          ) : (
            <EmptyState title="Not enough trading history for this interval" />
          )}
        </div>
      ) : (
        <ChartSkeleton className="border-0 p-0" />
      )}
    </Section>
  );
}
