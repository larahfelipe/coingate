'use client';

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type * as LightweightCharts from 'lightweight-charts';
import type {
  DeepPartial,
  IChartApi,
  MouseEventParams,
  TickMarkFormatter,
  TimeChartOptions,
} from 'lightweight-charts';

type LightweightChartsModule = typeof LightweightCharts;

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
  volume: string;
  transparent: string;
};

let probe: CanvasRenderingContext2D | null = null;
const themeCache = new Map<'light' | 'dark', ChartTheme>();
let chartsModulePromise: Promise<LightweightChartsModule> | null = null;

const loadLightweightCharts = () => {
  chartsModulePromise ??= import('lightweight-charts');
  return chartsModulePromise;
};

const domThemeListeners = new Set<() => void>();
let domThemeObserver: MutationObserver | null = null;

const getDomTheme = (): 'light' | 'dark' =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

const subscribeDomTheme = (listener: () => void) => {
  domThemeListeners.add(listener);
  if (!domThemeObserver && typeof MutationObserver !== 'undefined') {
    domThemeObserver = new MutationObserver(() => {
      domThemeListeners.forEach((notify) => notify());
    });
    domThemeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }
  return () => {
    domThemeListeners.delete(listener);
    if (!domThemeListeners.size && domThemeObserver) {
      domThemeObserver.disconnect();
      domThemeObserver = null;
    }
  };
};

// Tracks the actual .dark class on <html> rather than next-themes React state,
// so charts always read CSS variables after ThemeProvider updates the DOM.
export const useDomTheme = () =>
  useSyncExternalStore(subscribeDomTheme, getDomTheme, () => 'light' as const);

const resolveColor = (value: string, alpha = 1) => {
  if (!value) return `rgba(128, 128, 128, ${alpha.toFixed(3)})`;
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
  const key = getDomTheme();
  const cached = themeCache.get(key);
  if (cached) return cached;

  const styles = getComputedStyle(document.documentElement);
  const token = (name: string, alpha?: number) =>
    resolveColor(styles.getPropertyValue(`--${name}`).trim(), alpha);

  const theme: ChartTheme = {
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
    volume: token('muted-foreground', 0.28),
    transparent: token('background', 0),
  };

  themeCache.set(key, theme);
  return theme;
};

const YEAR_FMT = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  timeZone: 'UTC',
});
const MONTH_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  timeZone: 'UTC',
});
const DAY_FMT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const TIME_FMT = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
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

export function useLightweightChart<THandles>({
  setup,
  onCrosshairMove,
  options,
}: {
  setup: (chart: IChartApi, mod: LightweightChartsModule) => THandles;
  onCrosshairMove: (param: MouseEventParams, handles: THandles) => void;
  options?: DeepPartial<TimeChartOptions>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const handlesRef = useRef<THandles | null>(null);
  const moduleRef = useRef<LightweightChartsModule | null>(null);
  const fittedRef = useRef<unknown>(undefined);
  const lifeRef = useRef<{ alive: boolean }>({ alive: false });
  const [ready, setReady] = useState(false);

  const runSetup = useEffectEvent(setup);
  const handleMove = useEffectEvent(onCrosshairMove);
  const readOptions = useEffectEvent(() => options);

  useEffect(() => {
    const life = { alive: true };
    lifeRef.current = life;
    let chart: IChartApi | null = null;
    let unsubscribe: (() => void) | null = null;

    void loadLightweightCharts().then((mod) => {
      if (!life.alive) return;
      const container = containerRef.current;
      if (!container) return;

      const tickFormats: Partial<Record<number, Intl.DateTimeFormat>> = {
        [mod.TickMarkType.Year]: YEAR_FMT,
        [mod.TickMarkType.Month]: MONTH_FMT,
        [mod.TickMarkType.DayOfMonth]: DAY_FMT,
        [mod.TickMarkType.Time]: TIME_FMT,
      };
      const tickMarkFormatter: TickMarkFormatter = (time, type) =>
        typeof time === 'number'
          ? (tickFormats[type]?.format(time * 1_000) ?? null)
          : null;

      chart = mod.createChart(container, {
        autoSize: true,
        layout: {
          background: { type: mod.ColorType.Solid, color: 'transparent' },
          fontFamily: getComputedStyle(document.body).fontFamily,
          fontSize: 11,
          attributionLogo: true,
        },
        localization: { locale: 'en-US' },
        grid: {
          vertLines: { visible: false },
          horzLines: { style: mod.LineStyle.Solid },
        },
        rightPriceScale: {
          borderVisible: false,
          scaleMargins: { top: 0.12, bottom: 0.08 },
        },
        timeScale: {
          borderVisible: false,
          timeVisible: true,
          secondsVisible: false,
          tickMarkFormatter,
        },
        crosshair: {
          mode: mod.CrosshairMode.Magnet,
          vertLine: { style: mod.LineStyle.Dashed, labelVisible: true },
          horzLine: { style: mod.LineStyle.Dashed, labelVisible: true },
        },
        // Keep vertical touch swipes and wheel scrolling free for page scroll.
        handleScroll: { vertTouchDrag: false, mouseWheel: false },
        handleScale: { axisPressedMouseMove: false, mouseWheel: false },
        ...readOptions(),
      });

      const handles = runSetup(chart, mod);
      const onMove = (param: MouseEventParams) => handleMove(param, handles);
      chart.subscribeCrosshairMove(onMove);
      unsubscribe = () => chart?.unsubscribeCrosshairMove(onMove);

      moduleRef.current = mod;
      chartRef.current = chart;
      handlesRef.current = handles;
      setReady(true);
    });

    return () => {
      life.alive = false;
      unsubscribe?.();
      chart?.remove();
      chartRef.current = null;
      handlesRef.current = null;
      fittedRef.current = undefined;
      setReady(false);
    };
  }, []);

  return {
    containerRef,
    chartRef,
    handlesRef,
    moduleRef,
    fittedRef,
    lifeRef,
    ready,
  };
}
