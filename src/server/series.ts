import { type TimeSeriesPoint } from '@/types';

// Deduplicates points by timestamp (keeping the last value per second) and
// returns them sorted ascending for lightweight-charts and change calculations.
export function toTimeSeries(
  entries: Iterable<readonly [number, number | null | undefined]>,
): TimeSeriesPoint[] {
  const byTime = new Map<number, number>();
  for (const [time, value] of entries) {
    if (
      typeof time === 'number' &&
      Number.isFinite(time) &&
      typeof value === 'number' &&
      Number.isFinite(value)
    ) {
      byTime.set(time, value);
    }
  }
  return [...byTime.entries()]
    .sort(([a], [b]) => a - b)
    .map(([time, value]) => ({ time, value }));
}
