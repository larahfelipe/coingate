'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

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

import { ChartLegend, useChartLegend } from './chart-legend';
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

const precisionFor = (values: readonly number[]) => {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const spread = max - min;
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
  const legend = useChartLegend();
  const writeLegend = legend.write;
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const fittedRef = useRef<unknown>(undefined);

  const first = data[0];
  const last = data.at(-1);
  const format = (value: number) => `${formatTokenPrice(value)} ${unit}`;

  const handleCrosshairMove = useEffectEvent((param: MouseEventParams) => {
    const series = seriesRef.current;
    if (!series) return;

    const datum = param.time ? param.seriesData.get(series) : undefined;
    const point =
      datum && 'value' in datum && typeof datum.value === 'number'
        ? { time: Number(param.time), value: datum.value }
        : last;

    writeLegend(
      point ? `${formatTokenPrice(point.value)} ${unit}` : '',
      point ? formatChartTime(point.time) : '',
    );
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

    const onMove = (param: MouseEventParams) => handleCrosshairMove(param);

    chart.subscribeCrosshairMove(onMove);
    chartRef.current = chart;
    seriesRef.current = series;

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      fittedRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;

    const theme = readChartTheme(resolvedTheme);
    applyChartTheme(chart, theme);
    series.applyOptions({
      color: theme.primary,
      crosshairMarkerBackgroundColor: theme.primary,
    });
  }, [resolvedTheme]);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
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

    if (fittedRef.current !== data) {
      chart.timeScale().fitContent();
      fittedRef.current = data;
    }

    writeLegend(
      last ? `${formatTokenPrice(last.value)} ${unit}` : '',
      last ? formatChartTime(last.time) : '',
    );
  }, [data, last, unit, writeLegend]);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    const theme = readChartTheme(resolvedTheme);
    const lines = (
      [
        ['Min', lower, theme.down],
        ['Max', upper, theme.up],
      ] as const
    ).flatMap(([title, price, color]) =>
      price === null
        ? []
        : [
            series.createPriceLine({
              price,
              title,
              color,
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
    <figure className={cn('flex flex-col gap-2', className)}>
      <ChartLegend valueRef={legend.valueRef} timeRef={legend.timeRef} />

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
