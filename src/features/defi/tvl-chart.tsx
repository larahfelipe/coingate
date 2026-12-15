'use client';

import { useMemo, useState } from 'react';

import { AreaChart } from '@/components/charts/area-chart';
import { PercentChange } from '@/components/data/percent-change';
import { SegmentedControl } from '@/components/data/segmented-control';
import { EmptyState } from '@/components/data/states';
import { type TimeSeriesPoint } from '@/types';

const DAY = 86_400;

const RANGES = [
  { id: '30', label: '1M', days: 30 },
  { id: '90', label: '3M', days: 90 },
  { id: '365', label: '1Y', days: 365 },
  { id: 'all', label: 'All', days: null },
] as const;

type RangeId = (typeof RANGES)[number]['id'];

export function TvlChart({
  history,
  label,
}: {
  history: TimeSeriesPoint[];
  label: string;
}) {
  const [range, setRange] = useState<RangeId>('365');
  const days = RANGES.find((option) => option.id === range)?.days ?? null;

  const data = useMemo(() => {
    const last = history.at(-1);
    if (!last || days === null) return history;
    const start = last.time - days * DAY;
    return history.filter((point) => point.time >= start);
  }, [history, days]);

  const hasSeries = data.length > 1;
  const firstPoint = hasSeries ? data[0]! : null;
  const lastPoint = hasSeries ? data.at(-1)! : null;
  const change =
    firstPoint && lastPoint && firstPoint.value > 0
      ? ((lastPoint.value - firstPoint.value) / firstPoint.value) * 100
      : null;

  const spanDays =
    firstPoint && lastPoint
      ? Math.max(1, Math.round((lastPoint.time - firstPoint.time) / DAY))
      : null;
  const periodLabel =
    days === null
      ? 'since tracking began'
      : spanDays !== null && spanDays < days - 1
        ? `over the last ${spanDays} ${spanDays === 1 ? 'day' : 'days'}`
        : `over the last ${days} days`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground">
          {change !== null && (
            <>
              <PercentChange value={change} className="font-medium" />

              <span>{periodLabel}</span>
            </>
          )}
        </p>

        <SegmentedControl
          label="Time range"
          value={range}
          onChange={setRange}
          options={RANGES}
        />
      </div>

      {hasSeries ? (
        <AreaChart
          data={data}
          format="usd"
          tone="primary"
          fitKey={range}
          label={`${label}, ${periodLabel}`}
          height={300}
        />
      ) : (
        <EmptyState title="Not enough TVL history for this range" />
      )}
    </div>
  );
}
