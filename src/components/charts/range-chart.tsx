'use client';

import { useEffect } from 'react';

import type { AutoscaleInfo, ISeriesApi } from 'lightweight-charts';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { formatTokenPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type TimeSeriesPoint } from '@/types';

import {
  formatChartTime,
  MIN_SAFE_MOVE,
  minMoveFor,
  toTime,
} from './chart-format';
import { ChartLegend, useChartLegend } from './chart-legend';
import {
  applyChartTheme,
  readChartTheme,
  useDomTheme,
  useLightweightChart,
} from './use-lightweight-chart';

type RangeChartProps = {
  data: TimeSeriesPoint[];
  lower: number | null;
  upper: number | null;
  unit: string;
  label: string;
  height?: number;
  className?: string;
  fitKey?: string;
};

const MAX_AUTOSCALE_MULTIPLIER = 5;

const precisionFor = (values: readonly number[]) => {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const spread = max - min;
  const bySpread =
    spread > 0 ? 10 ** (Math.floor(Math.log10(spread)) - 3) : Infinity;
  return Math.max(MIN_SAFE_MOVE, Math.min(minMoveFor(values), bySpread));
};

// Include finite range bounds in autoscale unless they are far outside the
// observed history (e.g. Full range or huge custom bounds), which would crush
// the price line flat against the axis.
const includeBounds = (
  info: AutoscaleInfo | null,
  bounds: (number | null)[],
): AutoscaleInfo | null => {
  if (!info?.priceRange) return info;
  const { minValue, maxValue } = info.priceRange;
  const maxAllowed = maxValue * MAX_AUTOSCALE_MULTIPLIER;
  const minAllowed = minValue / MAX_AUTOSCALE_MULTIPLIER;
  const values = bounds.filter(
    (value): value is number =>
      value !== null &&
      Number.isFinite(value) &&
      value > 0 &&
      value >= minAllowed &&
      value <= maxAllowed,
  );
  if (values.length === 0) return info;
  return {
    ...info,
    priceRange: {
      minValue: Math.min(minValue, ...values),
      maxValue: Math.max(maxValue, ...values),
    },
  };
};

export function RangeChart({
  data,
  lower,
  upper,
  unit,
  label,
  height = 260,
  className,
  fitKey,
}: RangeChartProps) {
  const domTheme = useDomTheme();
  const legend = useChartLegend();
  const writeLegend = legend.write;

  const first = data[0];
  const last = data.at(-1);
  const format = (value: number) => `${formatTokenPrice(value)} ${unit}`;

  const {
    containerRef,
    chartRef,
    handlesRef,
    moduleRef,
    fittedRef,
    lifeRef,
    ready,
    failed,
    retry,
  } = useLightweightChart<ISeriesApi<'Line'>>({
    setup: (chart, mod) =>
      chart.addSeries(mod.LineSeries, {
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: true,
      }),
    onCrosshairMove: (param, series) => {
      const datum =
        param.time !== undefined ? param.seriesData.get(series) : undefined;
      const point =
        datum && 'value' in datum && typeof datum.value === 'number'
          ? { time: Number(param.time), value: datum.value }
          : last;

      writeLegend(
        point ? `${formatTokenPrice(point.value)} ${unit}` : '',
        point ? formatChartTime(point.time) : '',
      );
    },
  });

  useEffect(() => {
    if (!ready) return;
    const chart = chartRef.current;
    const series = handlesRef.current;
    if (!chart || !series) return;

    const theme = readChartTheme();
    applyChartTheme(chart, theme);
    series.applyOptions({
      color: theme.primary,
      crosshairMarkerBackgroundColor: theme.primary,
    });
  }, [ready, domTheme, chartRef, handlesRef]);

  useEffect(() => {
    writeLegend(
      last ? `${formatTokenPrice(last.value)} ${unit}` : '',
      last ? formatChartTime(last.time) : '',
    );
    if (!ready) return;
    const chart = chartRef.current;
    const series = handlesRef.current;
    if (!chart || !series) return;

    series.applyOptions({
      priceFormat: {
        type: 'custom',
        formatter: formatTokenPrice,
        minMove: precisionFor(data.map((point) => point.value)),
      },
    });
    series.setData(
      data.map((point) => ({ time: toTime(point.time), value: point.value })),
    );

    const viewKey = fitKey ?? data;
    if (fittedRef.current !== viewKey) {
      chart.timeScale().fitContent();
      fittedRef.current = viewKey;
    }
  }, [
    ready,
    data,
    last,
    unit,
    fitKey,
    writeLegend,
    chartRef,
    handlesRef,
    fittedRef,
  ]);

  useEffect(() => {
    if (!ready) return;
    const series = handlesRef.current;
    const mod = moduleRef.current;
    const life = lifeRef.current;
    if (!series || !mod || !life.alive) return;

    const theme = readChartTheme();
    const lines = (
      [
        ['Min', lower, theme.down],
        ['Max', upper, theme.up],
      ] as const
    ).flatMap(([title, price, color]) =>
      price === null || !Number.isFinite(price)
        ? []
        : [
            series.createPriceLine({
              price,
              title,
              color,
              lineWidth: 1,
              lineStyle: mod.LineStyle.Dashed,
              axisLabelVisible: true,
            }),
          ],
    );

    series.applyOptions({
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) =>
        includeBounds(original(), [lower, upper]),
    });

    return () => {
      if (!life.alive) return;
      for (const line of lines) series.removePriceLine(line);
    };
  }, [ready, lower, upper, domTheme, handlesRef, moduleRef, lifeRef]);

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <ChartLegend valueRef={legend.valueRef} timeRef={legend.timeRef} />

      {failed ? (
        <EmptyState
          title="Chart could not load"
          description="The chart renderer failed to initialize."
          action={
            <Button variant="outline" size="sm" onClick={retry}>
              Retry
            </Button>
          }
          className="justify-center"
        />
      ) : (
        <div ref={containerRef} style={{ height }} className="w-full" />
      )}

      <figcaption className="sr-only">
        {label}

        {first && last
          ? `: from ${format(first.value)} on ${formatChartTime(first.time)} to ${format(last.value)} on ${formatChartTime(last.time)}.`
          : ': no data.'}

        {lower !== null && upper !== null
          ? ` Selected range: ${format(lower)} to ${format(upper)}.`
          : ''}
      </figcaption>
    </figure>
  );
}
