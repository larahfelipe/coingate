'use client';

import { useSyncExternalStore } from 'react';

import { formatAge, formatDateTime, formatRelativeTime } from '@/lib/format';

const TICK_MS = 15_000;
const listeners = new Set<() => void>();
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (!timer) {
    now ||= Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((notify) => notify());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
      now = 0;
    }
  };
};

const getSnapshot = () => now || (now = Date.now());
const getServerSnapshot = () => null;

const useNow = () =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

type RelativeTimeProps = {
  value: string | number | null | undefined;
  variant?: 'relative' | 'age';
  className?: string;
};

export function RelativeTime({
  value,
  variant = 'relative',
  className,
}: RelativeTimeProps) {
  const current = useNow();
  const absolute = formatDateTime(value);
  const date = value === null || value === undefined ? null : new Date(value);
  const iso =
    date && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined;

  const label =
    current === null
      ? absolute
      : variant === 'age'
        ? formatAge(value, current)
        : formatRelativeTime(value, current);

  return (
    <time dateTime={iso} title={absolute} className={className}>
      {label}
    </time>
  );
}
