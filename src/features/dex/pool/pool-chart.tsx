'use client';

import { useMemo, useState } from 'react';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LoaderCircle, RotateCw } from 'lucide-react';

import { CandlestickChart } from '@/components/charts/candlestick-chart';
import { Section } from '@/components/data/section';
import { SegmentedControl } from '@/components/data/segmented-control';
import { ChartSkeleton } from '@/components/data/skeletons';
import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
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
  initialFetchedAt: number;
};

type CandlesSnapshot<T extends string> = {
  interval: T;
  candles: Candle[];
};

const pollMsFor = (interval: string) =>
  interval === '15m' || interval === '1h' ? 120_000 : 600_000;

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

  const intervalOptions = useMemo(
    () => intervals.map((id) => ({ id, label: id })),
    [intervals],
  );

  const pollMs = pollMsFor(timeframe);

  const query = useQuery({
    queryKey: ['pool-ohlcv', network, address, timeframe],
    queryFn: async ({ signal }): Promise<CandlesSnapshot<T>> => ({
      interval: timeframe,
      candles: await fetchApi<Candle[]>(
        `/api/pools/${encodeURIComponent(network)}/${encodeURIComponent(address)}/ohlcv`,
        { timeframe },
        signal,
      ),
    }),
    initialData:
      timeframe === initialInterval
        ? { interval: initialInterval, candles: initialCandles }
        : undefined,
    initialDataUpdatedAt:
      timeframe === initialInterval ? initialFetchedAt : undefined,
    placeholderData: keepPreviousData,
    staleTime: pollMs,
    refetchInterval: (state) =>
      state.state.status === 'error' ? false : pollMs,
  });

  const snapshot = query.data;
  const displayedInterval = snapshot?.interval ?? timeframe;
  const updatedAt =
    query.dataUpdatedAt > 0 && !query.isError ? query.dataUpdatedAt : null;

  return (
    <Section
      title={`${pairLabel} price (USD)`}
      description={
        <span className="inline-flex items-center gap-1.5">
          <span>
            {`${query.isError && !snapshot ? timeframe : displayedInterval} candles · up to 500 periods`}
          </span>

          {query.isFetching && !query.isPending && (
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
      updatedAt={updatedAt}
    >
      {query.isError && !snapshot && !query.isFetching ? (
        <EmptyState
          role="alert"
          title="Chart data is unavailable"
          description="GeckoTerminal did not return candles for this interval."
          action={
            <Button
              variant="outline"
              size="sm"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <RotateCw
                className={cn(query.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
              Try again
            </Button>
          }
        />
      ) : snapshot ? (
        <div className="flex flex-col gap-3">
          {query.isError && (
            <p
              role="status"
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
            >
              <span>
                Live chart refresh paused — GeckoTerminal did not respond.
              </span>

              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Retry
              </Button>
            </p>
          )}

          {snapshot.candles.length > 1 ? (
            <CandlestickChart
              candles={snapshot.candles}
              label={`${pairLabel} ${displayedInterval} candles in USD`}
              fitKey={displayedInterval}
              className={cn(
                'transition-opacity',
                query.isPlaceholderData && 'opacity-60',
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
