'use client';

import { useEffect, useRef } from 'react';

import { useTheme } from 'next-themes';

import {
  type AutoscaleInfo,
  type IChartApi,
  type ISeriesApi,
  LineSeries,
  LineStyle,
  type MouseEventParams,
} from 'lightweight-charts';

import { formatTokenPrice } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type TimeSeriesPoint } from '@/types';

import {
  applyChartTheme,
  createBaseChart,
  formatChartTime,
  minMoveFor,
  readChartTheme,
  toTime,
} from './chart-utils';

type RangeChartProps = {
  data: TimeSeriesPoint[];
  lower: number | null;
  upper: number | null;
  unit: string;
  label: string;
  height?: number;
  className?: string;
};

const precisionFor = (values: number[]) => {
  const spread = Math.max(...values) - Math.min(...values);
  const bySpread =
    spread > 0 ? 10 ** (Math.floor(Math.log10(spread)) - 3) : Infinity;
  return Math.min(minMoveFor(values), bySpread);
};

const includeBounds = (
  info: AutoscaleInfo | null,
  bounds: (number | null)[],
): AutoscaleInfo | null => {
  if (!info?.priceRange) return info;
  const values = bounds.filter((value): value is number => value !== null);
  return {
    ...info,
    priceRange: {
      minValue: Math.min(info.priceRange.minValue, ...values),
      maxValue: Math.max(info.priceRange.maxValue, ...values),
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
}: RangeChartProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const legendValueRef = useRef<HTMLSpanElement>(null);
  const legendTimeRef = useRef<HTMLSpanElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const latestRef = useRef<TimeSeriesPoint | undefined>(undefined);
  const unitRef = useRef(unit);

  const first = data[0];
  const last = data.at(-1);
  const format = (value: number) => `${formatTokenPrice(value)} ${unit}`;

  useEffect(() => {
    unitRef.current = unit;
    latestRef.current = last;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createBaseChart(container);
    const series = chart.addSeries(LineSeries, {
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
    });

    const showLegend = (point: TimeSeriesPoint | undefined) => {
      if (!legendValueRef.current || !legendTimeRef.current) return;
      legendValueRef.current.textContent = point
        ? `${formatTokenPrice(point.value)} ${unitRef.current}`
        : '';
      legendTimeRef.current.textContent = point
        ? formatChartTime(point.time)
        : '';
    };

    const onMove = (param: MouseEventParams) => {
      const datum = param.time ? param.seriesData.get(series) : undefined;
      showLegend(
        datum && 'value' in datum && typeof datum.value === 'number'
          ? { time: Number(param.time), value: datum.value }
          : latestRef.current,
      );
    };

    chart.subscribeCrosshairMove(onMove);
    chartRef.current = chart;
    seriesRef.current = series;

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    const theme = readChartTheme();
    applyChartTheme(chart, theme);

    series.applyOptions({
      color: theme.primary,
      crosshairMarkerBackgroundColor: theme.primary,
      priceFormat: {
        type: 'custom',
        formatter: formatTokenPrice,
        minMove: precisionFor(data.map((point) => point.value)),
      },
    });
    series.setData(
      data.map((point) => ({ time: toTime(point.time), value: point.value })),
    );
    chart.timeScale().fitContent();

    if (legendValueRef.current && legendTimeRef.current) {
      legendValueRef.current.textContent = last
        ? `${formatTokenPrice(last.value)} ${unit}`
        : '';
      legendTimeRef.current.textContent = last
        ? formatChartTime(last.time)
        : '';
    }
  }, [data, last, unit, resolvedTheme]);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    const theme = readChartTheme();
    const lines = (
      [
        ['Min', lower],
        ['Max', upper],
      ] as const
    ).flatMap(([title, price]) =>
      price === null
        ? []
        : [
            series.createPriceLine({
              price,
              title,
              color: theme.muted,
              lineWidth: 1,
              lineStyle: LineStyle.Dashed,
              axisLabelVisible: true,
            }),
          ],
    );

    series.applyOptions({
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) =>
        includeBounds(original(), [lower, upper]),
    });

    return () => {
      if (seriesRef.current !== series) return;
      for (const line of lines) series.removePriceLine(line);
    };
  }, [lower, upper, resolvedTheme]);

  return (
    <figure className={cn('relative', className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-10 flex flex-col"
      >
        <span ref={legendValueRef} className="text-sm font-semibold tabular" />

        <span
          ref={legendTimeRef}
          className="text-[0.7rem] text-muted-foreground tabular"
        />
      </div>

      <div ref={containerRef} style={{ height }} className="w-full" />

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
