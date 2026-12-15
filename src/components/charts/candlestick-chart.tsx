'use client';

import { useCallback, useEffect, useEffectEvent, useRef } from 'react';

import { useTheme } from 'next-themes';

import {
  CandlestickSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
} from 'lightweight-charts';

import { formatCompactUsd, formatPercent } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type Candle } from '@/types';

import {
  applyChartTheme,
  createBaseChart,
  formatChartTime,
  formatValue,
  minMoveFor,
  readChartTheme,
  toTime,
} from './chart-utils';

type CandlestickChartProps = {
  candles: Candle[];
  label: string;
  height?: number;
  className?: string;
  fitKey?: string;
};

export function CandlestickChart({
  candles,
  label,
  height = 380,
  className,
  fitKey,
}: CandlestickChartProps) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const fittedRef = useRef<unknown>(undefined);

  const openRef = useRef<HTMLSpanElement>(null);
  const highRef = useRef<HTMLSpanElement>(null);
  const lowRef = useRef<HTMLSpanElement>(null);
  const closeRef = useRef<HTMLSpanElement>(null);
  const changeRef = useRef<HTMLSpanElement>(null);
  const volRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);

  const first = candles[0];
  const last = candles.at(-1);

  const writeOhlc = useCallback((candle: Candle | undefined) => {
    if (!candle) {
      if (openRef.current) openRef.current.textContent = '';
      if (highRef.current) highRef.current.textContent = '';
      if (lowRef.current) lowRef.current.textContent = '';
      if (closeRef.current) closeRef.current.textContent = '';
      if (changeRef.current) changeRef.current.textContent = '';
      if (volRef.current) volRef.current.textContent = '';
      if (timeRef.current) timeRef.current.textContent = '';
      return;
    }

    const change =
      candle.open > 0 ? ((candle.close - candle.open) / candle.open) * 100 : 0;

    if (openRef.current)
      openRef.current.textContent = formatValue(candle.open, 'price');
    if (highRef.current)
      highRef.current.textContent = formatValue(candle.high, 'price');
    if (lowRef.current)
      lowRef.current.textContent = formatValue(candle.low, 'price');
    if (closeRef.current)
      closeRef.current.textContent = formatValue(candle.close, 'price');
    if (changeRef.current) {
      changeRef.current.textContent = formatPercent(change, { signed: true });
      changeRef.current.className = cn(
        'text-xs font-medium tabular',
        Math.abs(change) < 0.005
          ? 'text-muted-foreground'
          : change > 0
            ? 'text-up'
            : 'text-down',
      );
    }
    if (volRef.current)
      volRef.current.textContent = formatCompactUsd(candle.volume);
    if (timeRef.current)
      timeRef.current.textContent = formatChartTime(candle.time);
  }, []);

  const handleCrosshairMove = useEffectEvent((param: MouseEventParams) => {
    const series = candleRef.current;
    const volume = volumeRef.current;
    if (!series || !volume) return;

    const bar = param.time ? param.seriesData.get(series) : undefined;
    const vol = param.time ? param.seriesData.get(volume) : undefined;

    if (
      bar &&
      'open' in bar &&
      typeof bar.open === 'number' &&
      'high' in bar &&
      typeof bar.high === 'number' &&
      'low' in bar &&
      typeof bar.low === 'number' &&
      'close' in bar &&
      typeof bar.close === 'number' &&
      param.time !== undefined
    ) {
      writeOhlc({
        time: Number(param.time),
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume:
          vol && 'value' in vol && typeof vol.value === 'number'
            ? vol.value
            : 0,
      });
    } else {
      writeOhlc(last);
    }
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const chart = createBaseChart(container);
    candleRef.current = chart.addSeries(CandlestickSeries, {
      priceLineVisible: false,
    });
    volumeRef.current = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: 'volume' },
    });
    volumeRef.current
      .priceScale()
      .applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    const onMove = (param: MouseEventParams) => handleCrosshairMove(param);
    chart.subscribeCrosshairMove(onMove);
    chartRef.current = chart;

    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      chartRef.current = null;
      candleRef.current = null;
      volumeRef.current = null;
      fittedRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    const series = candleRef.current;
    const volume = volumeRef.current;
    if (!chart || !series || !volume) return;

    const theme = readChartTheme(resolvedTheme);
    applyChartTheme(chart, theme);

    series.applyOptions({
      upColor: theme.up,
      downColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
      borderVisible: false,
    });

    if (candles.length) {
      volume.setData(
        candles.map(({ time, open, close, volume: value }) => ({
          time: toTime(time),
          value,
          color: close >= open ? theme.upFill : theme.downFill,
        })),
      );
    }
  }, [candles, resolvedTheme]);

  useEffect(() => {
    const chart = chartRef.current;
    const series = candleRef.current;
    if (!chart || !series) return;

    series.applyOptions({
      priceFormat: {
        type: 'custom',
        formatter: (value: number) => formatValue(value, 'price'),
        minMove: minMoveFor(candles.map((candle) => candle.low)),
      },
    });
    series.setData(
      candles.map(({ time, open, high, low, close }) => ({
        time: toTime(time),
        open,
        high,
        low,
        close,
      })),
    );

    const viewKey = fitKey ?? candles;
    if (fittedRef.current !== viewKey) {
      chart.timeScale().fitContent();
      fittedRef.current = viewKey;
    }

    writeOhlc(last);
  }, [candles, fitKey, last, writeOhlc]);

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <div
        aria-hidden="true"
        className="flex min-h-9 flex-wrap items-end justify-between gap-x-4 gap-y-1 text-xs"
      >
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 tabular">
          <span className="text-muted-foreground">
            O <span ref={openRef} className="font-medium text-foreground" />
          </span>

          <span className="text-muted-foreground">
            H <span ref={highRef} className="font-medium text-foreground" />
          </span>

          <span className="text-muted-foreground">
            L <span ref={lowRef} className="font-medium text-foreground" />
          </span>

          <span className="text-muted-foreground">
            C <span ref={closeRef} className="font-medium text-foreground" />
          </span>

          <span ref={changeRef} />
        </div>

        <div className="flex items-baseline gap-3 text-[0.7rem] text-muted-foreground tabular">
          <span>
            Vol <span ref={volRef} className="font-medium text-foreground" />
          </span>

          <span ref={timeRef} />
        </div>
      </div>

      <div ref={containerRef} style={{ height }} className="w-full" />

      <figcaption className="sr-only">
        {label}

        {first && last
          ? `: ${candles.length} candles from ${formatChartTime(first.time)} to ${formatChartTime(last.time)}, last close ${formatValue(last.close, 'price')}.`
          : ': no data.'}
      </figcaption>
    </figure>
  );
}
