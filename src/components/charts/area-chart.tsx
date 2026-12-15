'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

import { useTheme } from 'next-themes';

import {
  AreaSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
} from 'lightweight-charts';

import { formatCompactUsd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type TimeSeriesPoint } from '@/types';

import { ChartLegend, useChartLegend } from './chart-legend';
import {
  applyChartTheme,
  createBaseChart,
  formatChartTime,
  formatValue,
  minMoveFor,
  priceTicksFormatter,
  readChartTheme,
  toTime,
  type ValueFormat,
} from './chart-utils';

type AreaChartProps = {
  data: TimeSeriesPoint[];
  volume?: TimeSeriesPoint[];
  volumeLabel?: string;
  format: ValueFormat;
  tone?: 'trend' | 'primary';
  label: string;
  height?: number;
  className?: string;
  fitKey?: string;
};

const legendText = (
  point: TimeSeriesPoint | undefined,
  volume: number | null | undefined,
  format: ValueFormat,
) =>
  [
    point ? formatValue(point.value, format) : '',
    point ? formatChartTime(point.time) : '',
    formatCompactUsd(volume),
  ] as const;

export function AreaChart({
  data,
  volume,
  volumeLabel = 'Volume',
  format,
  tone = 'trend',
  label,
  height = 320,
  className,
  fitKey,
}: AreaChartProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const legend = useChartLegend();
  const writeLegend = legend.write;
  const chartRef = useRef<IChartApi | null>(null);
  const areaRef = useRef<ISeriesApi<'Area'> | null>(null);
  const volumeRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const fittedRef = useRef<unknown>(undefined);

  const first = data[0];
  const last = data.at(-1);
  const lastVolume = volume?.at(-1);
  const isUp = !first || !last || last.value >= first.value;
  const hasVolume = !!volume?.length;

  const handleCrosshairMove = useEffectEvent((param: MouseEventParams) => {
    const area = areaRef.current;
    const histogram = volumeRef.current;
    if (!area || !histogram) return;

    const valueAt = (series: ISeriesApi<'Area'> | ISeriesApi<'Histogram'>) => {
      const datum = param.seriesData.get(series);
      return datum && 'value' in datum && typeof datum.value === 'number'
        ? datum.value
        : null;
    };

    const price = param.time ? valueAt(area) : null;
    writeLegend(
      ...(price === null || param.time === undefined
        ? legendText(last, lastVolume?.value, format)
        : legendText(
            { time: Number(param.time), value: price },
            valueAt(histogram),
            format,
          )),
    );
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

    const onMove = (param: MouseEventParams) => handleCrosshairMove(param);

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

    const theme = readChartTheme(resolvedTheme);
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
    });
    histogram.applyOptions({ color: theme.volume, visible: hasVolume });
  }, [tone, isUp, hasVolume, resolvedTheme]);

  useEffect(() => {
    const chart = chartRef.current;
    const area = areaRef.current;
    const histogram = volumeRef.current;
    if (!chart || !area || !histogram) return;

    area.applyOptions({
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

    chart.applyOptions({
      localization: {
        tickmarksPriceFormatter:
          format === 'price' ? priceTicksFormatter('$') : null,
      },
    });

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

    writeLegend(...legendText(last, lastVolume?.value, format));
  }, [data, volume, format, last, lastVolume, fitKey, writeLegend]);

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <ChartLegend
        valueRef={legend.valueRef}
        timeRef={legend.timeRef}
        extraLabel={hasVolume ? volumeLabel : undefined}
        extraRef={legend.extraRef}
      />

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
