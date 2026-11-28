'use client';

import { useMemo, useState } from 'react';

import { AreaChart } from '@/components/charts/area-chart';
import { PercentChange } from '@/components/data/percent-change';
import { SegmentedControl } from '@/components/data/segmented-control';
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

  const first = data[0]?.value;
  const last = data.at(-1)?.value;
  const change =
    first && last !== undefined ? ((last - first) / first) * 100 : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {change !== null && (
            <PercentChange value={change} className="font-medium" />
          )}

          {days === null
            ? 'since tracking began'
            : `over the last ${days} days`}
        </p>

        <SegmentedControl
          label="Time range"
          value={range}
          onChange={setRange}
          options={RANGES}
        />
      </div>

      <AreaChart
        data={data}
        format="usd"
        tone="primary"
        label={`${label}, ${days === null ? 'all time' : `last ${days} days`}`}
        height={300}
      />
    </div>
  );
}
