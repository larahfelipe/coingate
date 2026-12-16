'use client';

import { useEffect } from 'react';

import type { ISeriesApi } from 'lightweight-charts';

import { EmptyState } from '@/components/data/states';
import { Button } from '@/components/ui';
import { formatCompactUsd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type TimeSeriesPoint } from '@/types';

import {
  formatChartTime,
  formatValue,
  minMoveFor,
  priceTicksFormatter,
  toTime,
  type ValueFormat,
} from './chart-format';
import { ChartLegend, useChartLegend } from './chart-legend';
import {
  applyChartTheme,
  readChartTheme,
  useDomTheme,
  useLightweightChart,
} from './use-lightweight-chart';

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

type AreaHandles = {
  area: ISeriesApi<'Area'>;
  histogram: ISeriesApi<'Histogram'>;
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
  const domTheme = useDomTheme();
  const legend = useChartLegend();
  const writeLegend = legend.write;

  const first = data[0];
  const last = data.at(-1);
  const lastVolume = volume?.at(-1);
  const isUp = !first || !last || last.value >= first.value;
  const hasVolume = !!volume?.length;

  const {
    containerRef,
    chartRef,
    handlesRef,
    fittedRef,
    ready,
    failed,
    retry,
  } = useLightweightChart<AreaHandles>({
    setup: (chart, mod) => {
      const area = chart.addSeries(mod.AreaSeries, {
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: true,
      });
      const histogram = chart.addSeries(mod.HistogramSeries, {
        priceScaleId: 'volume',
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat: { type: 'volume' },
      });
      histogram
        .priceScale()
        .applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      return { area, histogram };
    },
    onCrosshairMove: (param, { area, histogram }) => {
      const valueAt = (
        series: ISeriesApi<'Area'> | ISeriesApi<'Histogram'>,
      ) => {
        const datum = param.seriesData.get(series);
        return datum && 'value' in datum && typeof datum.value === 'number'
          ? datum.value
          : null;
      };

      const price = param.time !== undefined ? valueAt(area) : null;
      writeLegend(
        ...(price === null || param.time === undefined
          ? legendText(last, lastVolume?.value, format)
          : legendText(
              { time: Number(param.time), value: price },
              valueAt(histogram),
              format,
            )),
      );
    },
  });

  useEffect(() => {
    if (!ready) return;
    const chart = chartRef.current;
    const handles = handlesRef.current;
    if (!chart || !handles) return;

    const theme = readChartTheme();
    applyChartTheme(chart, theme);

    const [line, fill] =
      tone === 'primary'
        ? [theme.primary, theme.primaryFill]
        : isUp
          ? [theme.up, theme.upFill]
          : [theme.down, theme.downFill];

    handles.area.applyOptions({
      lineColor: line,
      topColor: fill,
      bottomColor: theme.transparent,
      crosshairMarkerBackgroundColor: line,
    });
    handles.histogram.applyOptions({ color: theme.volume, visible: hasVolume });
  }, [ready, tone, isUp, hasVolume, domTheme, chartRef, handlesRef]);

  useEffect(() => {
    writeLegend(...legendText(last, lastVolume?.value, format));
    if (!ready) return;
    const chart = chartRef.current;
    const handles = handlesRef.current;
    if (!chart || !handles) return;

    const minMove =
      format === 'usd' ? 1 : minMoveFor(data.map((point) => point.value));

    handles.area.applyOptions({
      priceFormat: {
        type: 'custom',
        formatter: (value: number) => formatValue(value, format),
        minMove,
      },
    });
    handles.area.setData(
      data.map((point) => ({ time: toTime(point.time), value: point.value })),
    );

    chart.applyOptions({
      localization: {
        tickmarksPriceFormatter:
          format === 'price' ? priceTicksFormatter('$') : null,
      },
    });

    handles.histogram.setData(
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
  }, [
    ready,
    data,
    volume,
    format,
    last,
    lastVolume,
    fitKey,
    writeLegend,
    chartRef,
    handlesRef,
    fittedRef,
  ]);

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <ChartLegend
        valueRef={legend.valueRef}
        timeRef={legend.timeRef}
        extraLabel={hasVolume ? volumeLabel : undefined}
        extraRef={legend.extraRef}
      />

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
          ? `: from ${formatValue(first.value, format)} on ${formatChartTime(first.time)} to ${formatValue(last.value, format)} on ${formatChartTime(last.time)}.`
          : ': no data.'}
      </figcaption>
    </figure>
  );
}
