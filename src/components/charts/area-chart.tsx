'use client';

import { useEffect, useRef } from 'react';

import { useTheme } from 'next-themes';

import {
  AreaSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
} from 'lightweight-charts';

import { cn } from '@/lib/utils';
import { type TimeSeriesPoint } from '@/types';

import {
  applyChartTheme,
  createBaseChart,
  formatChartTime,
  formatValue,
  minMoveFor,
  readChartTheme,
  toTime,
  type ValueFormat,
} from './chart-utils';

type AreaChartProps = {
  data: TimeSeriesPoint[];
  volume?: TimeSeriesPoint[];
  format: ValueFormat;
  tone?: 'trend' | 'primary';
  label: string;
  height?: number;
  className?: string;
  fitKey?: string;
};

export function AreaChart({
  data,
  volume,
  format,
  tone = 'trend',
  label,
  height = 320,
  className,
  fitKey,
}: AreaChartProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const legendValueRef = useRef<HTMLSpanElement>(null);
  const legendTimeRef = useRef<HTMLSpanElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const areaRef = useRef<ISeriesApi<'Area'> | null>(null);
  const volumeRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const latestRef = useRef<TimeSeriesPoint | undefined>(undefined);
  const formatRef = useRef(format);
  const fittedRef = useRef<unknown>(undefined);

  const first = data[0];
  const last = data.at(-1);
  const isUp = !first || !last || last.value >= first.value;
  const hasVolume = !!volume?.length;

  useEffect(() => {
    formatRef.current = format;
    latestRef.current = last;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createBaseChart(container);
    const area = chart.addSeries(AreaSeries, {
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
    });
    const histogram = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: 'volume' },
    });
    histogram
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    const showLegend = (point: TimeSeriesPoint | undefined) => {
      if (!legendValueRef.current || !legendTimeRef.current) return;
      legendValueRef.current.textContent = point
        ? formatValue(point.value, formatRef.current)
        : '';
      legendTimeRef.current.textContent = point
        ? formatChartTime(point.time)
        : '';
    };

    const onMove = (param: MouseEventParams) => {
      const datum = param.time ? param.seriesData.get(area) : undefined;
      showLegend(
        datum && 'value' in datum && typeof datum.value === 'number'
          ? { time: Number(param.time), value: datum.value }
          : latestRef.current,
      );
    };

    chart.subscribeCrosshairMove(onMove);
    chartRef.current = chart;
    areaRef.current = area;
    volumeRef.current = histogram;

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
      areaRef.current = null;
      volumeRef.current = null;
      fittedRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const area = areaRef.current;
    const histogram = volumeRef.current;
    if (!chart || !area || !histogram) return;

    const theme = readChartTheme();
    applyChartTheme(chart, theme);

    const [line, fill] =
      tone === 'primary'
        ? [theme.primary, theme.primaryFill]
        : isUp
          ? [theme.up, theme.upFill]
          : [theme.down, theme.downFill];

    area.applyOptions({
      lineColor: line,
      topColor: fill,
      bottomColor: theme.transparent,
      crosshairMarkerBackgroundColor: line,
      priceFormat: {
        type: 'custom',
        formatter: (value: number) => formatValue(value, format),
        minMove:
          format === 'price' ? minMoveFor(data.map((point) => point.value)) : 1,
      },
    });
    area.setData(
      data.map((point) => ({ time: toTime(point.time), value: point.value })),
    );

    histogram.applyOptions({ color: theme.grid, visible: hasVolume });
    histogram.setData(
      (volume ?? []).map((point) => ({
        time: toTime(point.time),
        value: point.value,
      })),
    );

    const viewKey = fitKey ?? data;
    if (fittedRef.current !== viewKey) {
      chart.timeScale().fitContent();
      fittedRef.current = viewKey;
    }

    if (legendValueRef.current && legendTimeRef.current) {
      legendValueRef.current.textContent = last
        ? formatValue(last.value, format)
        : '';
      legendTimeRef.current.textContent = last
        ? formatChartTime(last.time)
        : '';
    }
  }, [
    data,
    volume,
    format,
    tone,
    isUp,
    hasVolume,
    last,
    fitKey,
    resolvedTheme,
  ]);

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
          ? `: from ${formatValue(first.value, format)} on ${formatChartTime(first.time)} to ${formatValue(last.value, format)} on ${formatChartTime(last.time)}.`
          : ': no data.'}
      </figcaption>
    </figure>
  );
}
