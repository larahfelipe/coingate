'use client';

import { useEffect, useRef } from 'react';

import { useTheme } from 'next-themes';

import {
  CandlestickSeries,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
} from 'lightweight-charts';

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
    chartRef.current = chart;

    return () => {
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

    const theme = readChartTheme();
    applyChartTheme(chart, theme);

    series.applyOptions({
      upColor: theme.up,
      downColor: theme.down,
      wickUpColor: theme.up,
      wickDownColor: theme.down,
      borderVisible: false,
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
    volume.setData(
      candles.map(({ time, open, close, volume: value }) => ({
        time: toTime(time),
        value,
        color: close >= open ? theme.upFill : theme.downFill,
      })),
    );

    const viewKey = fitKey ?? candles;
    if (fittedRef.current !== viewKey) {
      chart.timeScale().fitContent();
      fittedRef.current = viewKey;
    }
  }, [candles, fitKey, resolvedTheme]);

  const first = candles[0];
  const last = candles.at(-1);

  return (
    <figure className={cn('relative', className)}>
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
