'use client';

import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'coingate:watchlist:coins';
const MAX_ITEMS = 250;
const EMPTY: readonly string[] = [];

const listeners = new Set<() => void>();
const notifyAll = () => listeners.forEach((notify) => notify());
let cache: { raw: string | null; ids: readonly string[] } = {
  raw: null,
  ids: EMPTY,
};

const parse = (raw: string | null): readonly string[] => {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter((id): id is string => typeof id === 'string'),
          ),
        ].slice(0, MAX_ITEMS)
      : EMPTY;
  } catch {
    return EMPTY;
  }
};

const read = () => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return cache.ids;
  }
  if (raw !== cache.raw) cache = { raw, ids: parse(raw) };
  return cache.ids;
};

const write = (ids: readonly string[]) => {
  const raw = JSON.stringify(ids);
  try {
    localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    return;
  }
  cache = { raw, ids };
  notifyAll();
};

const onStorage = (event: StorageEvent) => {
  if (event.key === STORAGE_KEY || event.key === null) notifyAll();
};

const subscribe = (listener: () => void) => {
  if (!listeners.size) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
};

const getServerSnapshot = () => EMPTY;

export function useWatchlist() {
  const ids = useSyncExternalStore(subscribe, read, getServerSnapshot);

  const toggle = useCallback((id: string) => {
    const current = read();
    write(
      current.includes(id)
        ? current.filter((existing) => existing !== id)
        : [...current, id].slice(-MAX_ITEMS),
    );
  }, []);

  const has = useCallback((id: string) => ids.includes(id), [ids]);

  return { ids, has, toggle };
}
