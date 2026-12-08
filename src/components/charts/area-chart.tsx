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
  const latestRef = useRef<TimeSeriesPoint | undefined>(undefined);
  const latestVolumeRef = useRef<TimeSeriesPoint | undefined>(undefined);
  const formatRef = useRef(format);
  const fittedRef = useRef<unknown>(undefined);

  const first = data[0];
  const last = data.at(-1);
  const lastVolume = volume?.at(-1);
  const isUp = !first || !last || last.value >= first.value;
  const hasVolume = !!volume?.length;

  useEffect(() => {
    formatRef.current = format;
    latestRef.current = last;
    latestVolumeRef.current = lastVolume;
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

    const valueAt = (
      param: MouseEventParams,
      series: ISeriesApi<'Area'> | ISeriesApi<'Histogram'>,
    ) => {
      const datum = param.seriesData.get(series);
      return datum && 'value' in datum && typeof datum.value === 'number'
        ? datum.value
        : null;
    };

    const onMove = (param: MouseEventParams) => {
      const price = param.time ? valueAt(param, area) : null;
      writeLegend(
        ...(price === null || param.time === undefined
          ? legendText(
              latestRef.current,
              latestVolumeRef.current?.value,
              formatRef.current,
            )
          : legendText(
              { time: Number(param.time), value: price },
              valueAt(param, histogram),
              formatRef.current,
            )),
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
  }, [writeLegend]);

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

    chart.applyOptions({
      localization: {
        tickmarksPriceFormatter:
          format === 'price' ? priceTicksFormatter('$') : null,
      },
    });

    histogram.applyOptions({ color: theme.volume, visible: hasVolume });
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
  }, [
    data,
    volume,
    format,
    tone,
    isUp,
    hasVolume,
    last,
    lastVolume,
    fitKey,
    resolvedTheme,
    writeLegend,
  ]);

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
