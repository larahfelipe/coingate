import { type TimeSeriesPoint } from '@/types';

// Maximum valid JavaScript Date timestamp in Unix seconds (±8.64e15 ms).
export const MAX_UNIX_SECONDS = 8.64e12;

export const isValidUnixSeconds = (time: unknown): time is number =>
  typeof time === 'number' &&
  Number.isFinite(time) &&
  time > 0 &&
  time <= MAX_UNIX_SECONDS;

// Deduplicates points by timestamp (keeping the last value per second) and
// returns them sorted ascending for lightweight-charts and change calculations.
export function toTimeSeries(
  entries: Iterable<readonly [number, number | null | undefined]>,
): TimeSeriesPoint[] {
  const byTime = new Map<number, number>();
  for (const [time, value] of entries) {
    if (
      isValidUnixSeconds(time) &&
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
