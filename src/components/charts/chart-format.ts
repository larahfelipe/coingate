import type {
  TickmarksPriceFormatterFn,
  UTCTimestamp,
} from 'lightweight-charts';

import {
  EMPTY_VALUE,
  formatBtc,
  formatCompactUsd,
  formatPricePlain,
} from '@/lib/format';

export type ValueFormat = 'price' | 'usd' | 'btc';

const MAX_TICK_DECIMALS = 12;
// Below 1e-15, IEEE-754 makes Math.round(1 / minMove) non-powers-of-10 and
// lightweight-charts throws "unexpected base". 1e-12 matches MAX_TICK_DECIMALS.
export const MIN_SAFE_MOVE = 1e-12;
const MAX_DATE_MS = 8.64e15;
const tickNumberFormatters = new Map<number, Intl.NumberFormat>();

export const formatValue = (value: number, format: ValueFormat) => {
  switch (format) {
    case 'price':
      return formatPricePlain(value);
    case 'usd':
      return formatCompactUsd(value);
    case 'btc':
      return formatBtc(value);
  }
};

export const minMoveFor = (values: readonly number[]) => {
  let smallest = Infinity;
  for (const value of values) {
    if (Number.isFinite(value) && value > 0 && value < smallest) {
      smallest = value;
    }
  }
  if (!Number.isFinite(smallest) || smallest >= 1) return 0.01;
  return Math.max(MIN_SAFE_MOVE, 10 ** (Math.floor(Math.log10(smallest)) - 3));
};

export const decimalsFor = (step: number) => {
  if (!Number.isFinite(step) || step <= 0) return 2;
  let decimals = Math.min(
    MAX_TICK_DECIMALS,
    Math.max(0, -Math.floor(Math.log10(step))),
  );
  while (decimals < MAX_TICK_DECIMALS) {
    const scaled = step * 10 ** decimals;
    const rounded = Math.round(scaled);
    if (
      rounded !== 0 &&
      Math.abs(scaled - rounded) <= 1e-6 * Math.max(1, Math.abs(scaled))
    ) {
      break;
    }
    decimals += 1;
  }
  return decimals;
};

const numberFormatterFor = (decimals: number) => {
  let formatter = tickNumberFormatters.get(decimals);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    tickNumberFormatters.set(decimals, formatter);
  }
  return formatter;
};

// Axis ticks share one step, so they need only as many decimals as the step
// has: $62,500 rather than $62,500.00, and $0.00000125 where the step needs it.
export const priceTicksFormatter =
  (prefix: string, suffix = ''): TickmarksPriceFormatterFn =>
  (prices) => {
    const sorted = [...prices].sort((a, b) => a - b);
    let step = Infinity;
    for (let index = 1; index < sorted.length; index++) {
      const gap = sorted[index]! - sorted[index - 1]!;
      if (gap > 0 && gap < step) step = gap;
    }
    const decimals = Number.isFinite(step) ? decimalsFor(step) : 2;
    const number = numberFormatterFor(decimals);
    return prices.map((price) => `${prefix}${number.format(price)}${suffix}`);
  };

export const toTime = (seconds: number) => seconds as UTCTimestamp;

const timeLabel = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

export const formatChartTime = (seconds: number) => {
  const ms = seconds * 1_000;
  if (!Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) return EMPTY_VALUE;
  return `${timeLabel.format(ms)} UTC`;
};
