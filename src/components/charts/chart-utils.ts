import {
  ColorType,
  createChart,
  CrosshairMode,
  type DeepPartial,
  type IChartApi,
  LineStyle,
  type TimeChartOptions,
  type UTCTimestamp,
} from 'lightweight-charts';

import {
  formatCompact,
  formatCompactUsd,
  formatPricePlain,
} from '@/lib/format';

export type ValueFormat = 'price' | 'usd' | 'btc';

export type ChartTheme = {
  text: string;
  muted: string;
  grid: string;
  border: string;
  up: string;
  down: string;
  primary: string;
  upFill: string;
  downFill: string;
  primaryFill: string;
  transparent: string;
};

let probe: CanvasRenderingContext2D | null = null;

const resolveColor = (value: string, alpha = 1) => {
  probe ??= document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true });
  if (!probe) return value;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 255] = probe.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${((a / 255) * alpha).toFixed(3)})`;
};

export const readChartTheme = (): ChartTheme => {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string, alpha?: number) =>
    resolveColor(styles.getPropertyValue(`--${name}`).trim(), alpha);

  return {
    text: token('foreground'),
    muted: token('muted-foreground'),
    grid: token('border', 0.6),
    border: token('border'),
    up: token('up'),
    down: token('down'),
    primary: token('primary'),
    upFill: token('up', 0.16),
    downFill: token('down', 0.16),
    primaryFill: token('primary', 0.16),
    transparent: token('background', 0),
  };
};

export const formatValue = (value: number, format: ValueFormat) => {
  switch (format) {
    case 'price':
      return formatPricePlain(value);
    case 'usd':
      return formatCompactUsd(value);
    case 'btc':
      return `${formatCompact(value)} BTC`;
  }
};

export const minMoveFor = (values: number[]) => {
  const smallest = Math.min(
    ...values.filter((value) => value > 0).map(Math.abs),
  );
  if (!Number.isFinite(smallest) || smallest >= 1) return 0.01;
  return 10 ** (Math.floor(Math.log10(smallest)) - 3);
};

export const toTime = (seconds: number) => seconds as UTCTimestamp;

const timeLabel = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export const formatChartTime = (seconds: number) =>
  `${timeLabel.format(seconds * 1_000)} UTC`;

export const createBaseChart = (
  container: HTMLElement,
  options: DeepPartial<TimeChartOptions> = {},
): IChartApi =>
  createChart(container, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: 'transparent' },
      fontFamily: getComputedStyle(document.body).fontFamily,
      fontSize: 11,
      attributionLogo: true,
    },
    localization: { locale: 'en-US' },
    grid: {
      vertLines: { visible: false },
      horzLines: { style: LineStyle.Solid },
    },
    rightPriceScale: {
      borderVisible: false,
      scaleMargins: { top: 0.12, bottom: 0.08 },
    },
    timeScale: {
      borderVisible: false,
      timeVisible: true,
      secondsVisible: false,
    },
    crosshair: {
      mode: CrosshairMode.Magnet,
      vertLine: { style: LineStyle.Dashed, labelVisible: true },
      horzLine: { style: LineStyle.Dashed, labelVisible: true },
    },
    handleScale: { axisPressedMouseMove: false },
    ...options,
  });

export const applyChartTheme = (chart: IChartApi, theme: ChartTheme) =>
  chart.applyOptions({
    layout: { textColor: theme.muted },
    grid: { horzLines: { color: theme.grid } },
    crosshair: {
      vertLine: { color: theme.muted, labelBackgroundColor: theme.text },
      horzLine: { color: theme.muted, labelBackgroundColor: theme.text },
    },
  });
