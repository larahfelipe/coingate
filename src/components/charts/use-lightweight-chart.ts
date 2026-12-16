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

const MAX_DATE_MS = 8.64e15;

const FALLBACK_THEMES: Record<'light' | 'dark', ChartTheme> = {
  light: {
    text: 'rgba(24, 24, 27, 1)',
    muted: 'rgba(113, 113, 122, 1)',
    grid: 'rgba(228, 228, 231, 0.6)',
    border: 'rgba(228, 228, 231, 1)',
    up: 'rgba(22, 138, 84, 1)',
    down: 'rgba(217, 45, 32, 1)',
    primary: 'rgba(37, 99, 235, 1)',
    upFill: 'rgba(22, 138, 84, 0.16)',
    downFill: 'rgba(217, 45, 32, 0.16)',
    primaryFill: 'rgba(37, 99, 235, 0.16)',
    volume: 'rgba(113, 113, 122, 0.28)',
    transparent: 'rgba(255, 255, 255, 0)',
  },
  dark: {
    text: 'rgba(244, 244, 245, 1)',
    muted: 'rgba(161, 161, 170, 1)',
    grid: 'rgba(39, 39, 42, 0.6)',
    border: 'rgba(39, 39, 42, 1)',
    up: 'rgba(52, 211, 153, 1)',
    down: 'rgba(248, 113, 113, 1)',
    primary: 'rgba(96, 165, 250, 1)',
    upFill: 'rgba(52, 211, 153, 0.16)',
    downFill: 'rgba(248, 113, 113, 0.16)',
    primaryFill: 'rgba(96, 165, 250, 0.16)',
    volume: 'rgba(161, 161, 170, 0.28)',
    transparent: 'rgba(9, 9, 11, 0)',
  },
};

const loadLightweightCharts = () => {
  chartsModulePromise ??= import('lightweight-charts').catch((error) => {
    chartsModulePromise = null;
    throw error;
  });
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

const resolveColor = (value: string, fallback: string, alpha = 1) => {
  if (!value) return fallback;
  try {
    probe ??= document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true });
    if (!probe) return fallback;
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = value;
    probe.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0, a = 0] = probe.getImageData(0, 0, 1, 1).data;
    // Under canvas anti-fingerprinting, getImageData returns transparent [0,0,0,0].
    if (alpha > 0 && a === 0) return fallback;
    return `rgba(${r}, ${g}, ${b}, ${((a / 255) * alpha).toFixed(3)})`;
  } catch {
    return fallback;
  }
};

export const readChartTheme = (): ChartTheme => {
  const key = getDomTheme();
  const cached = themeCache.get(key);
  if (cached) return cached;

  const fallback = FALLBACK_THEMES[key];
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string, fallbackColor: string, alpha?: number) =>
    resolveColor(
      styles.getPropertyValue(`--${name}`).trim(),
      fallbackColor,
      alpha,
    );

  const theme: ChartTheme = {
    text: token('foreground', fallback.text),
    muted: token('muted-foreground', fallback.muted),
    grid: token('border', fallback.grid, 0.6),
    border: token('border', fallback.border),
    up: token('up', fallback.up),
    down: token('down', fallback.down),
    primary: token('primary', fallback.primary),
    upFill: token('up', fallback.upFill, 0.16),
    downFill: token('down', fallback.downFill, 0.16),
    primaryFill: token('primary', fallback.primaryFill, 0.16),
    volume: token('muted-foreground', fallback.volume, 0.28),
    transparent: token('background', fallback.transparent, 0),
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
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const runSetup = useEffectEvent(setup);
  const handleMove = useEffectEvent(onCrosshairMove);
  const readOptions = useEffectEvent(() => options);

  useEffect(() => {
    const life = { alive: true };
    lifeRef.current = life;
    let chart: IChartApi | null = null;
    let unsubscribe: (() => void) | null = null;

    void loadLightweightCharts()
      .then((mod) => {
        if (!life.alive) return;
        const container = containerRef.current;
        if (!container) return;

        const tickFormats: Partial<Record<number, Intl.DateTimeFormat>> = {
          [mod.TickMarkType.Year]: YEAR_FMT,
          [mod.TickMarkType.Month]: MONTH_FMT,
          [mod.TickMarkType.DayOfMonth]: DAY_FMT,
          [mod.TickMarkType.Time]: TIME_FMT,
        };
        const tickMarkFormatter: TickMarkFormatter = (time, type) => {
          if (typeof time !== 'number') return null;
          const ms = time * 1_000;
          if (!Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) return null;
          return tickFormats[type]?.format(ms) ?? null;
        };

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

        const logo =
          container.querySelector<HTMLAnchorElement>('a#tv-attr-logo');
        if (logo) {
          logo.rel = 'noopener noreferrer';
          logo.removeAttribute('id');
        }

        const handles = runSetup(chart, mod);
        const onMove = (param: MouseEventParams) => handleMove(param, handles);
        chart.subscribeCrosshairMove(onMove);
        unsubscribe = () => chart?.unsubscribeCrosshairMove(onMove);

        moduleRef.current = mod;
        chartRef.current = chart;
        handlesRef.current = handles;
        setFailed(false);
        setReady(true);
      })
      .catch((error) => {
        console.error(error);
        if (!life.alive) return;
        setFailed(true);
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
  }, [attempt]);

  const retry = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };

  return {
    containerRef,
    chartRef,
    handlesRef,
    moduleRef,
    fittedRef,
    lifeRef,
    ready,
    failed,
    retry,
  };
}
