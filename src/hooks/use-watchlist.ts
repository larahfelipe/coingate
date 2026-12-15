'use client';

import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'coingate:watchlist:coins';
const MAX_ITEMS = 100;
const VALID_ID = /^[\w.-]{1,128}$/;
const EMPTY: readonly string[] = [];

export const isValidWatchlistId = (value: unknown): value is string =>
  typeof value === 'string' &&
  VALID_ID.test(value) &&
  value !== '.' &&
  value !== '..';

export const parseWatchlistIds = (raw: string | null): readonly string[] => {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? [...new Set(value.filter(isValidWatchlistId))].slice(0, MAX_ITEMS)
      : EMPTY;
  } catch {
    return EMPTY;
  }
};

const listeners = new Set<() => void>();
const notifyAll = () => listeners.forEach((notify) => notify());
let cache: { raw: string | null; ids: readonly string[] } = {
  raw: null,
  ids: EMPTY,
};

const read = () => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return cache.ids;
  }
  if (raw !== cache.raw) cache = { raw, ids: parseWatchlistIds(raw) };
  return cache.ids;
};

const write = (ids: readonly string[]) => {
  const raw = JSON.stringify(ids);
  try {
    localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Keep the session updated in memory even if storage is full or blocked.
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

const toggleWatchlistId = (id: string) => {
  if (!isValidWatchlistId(id)) return;
  const current = read();
  if (current.includes(id)) {
    write(current.filter((existing) => existing !== id));
  } else if (current.length < MAX_ITEMS) {
    write([...current, id]);
  }
};

type WatchlistItemStatus = 'watched' | 'unwatched' | 'full';

export function useWatchlistStatus(id: string): {
  status: WatchlistItemStatus;
  toggle: () => void;
  limit: number;
} {
  const status = useSyncExternalStore<WatchlistItemStatus>(
    subscribe,
    () => {
      const current = read();
      if (current.includes(id)) return 'watched';
      return current.length >= MAX_ITEMS ? 'full' : 'unwatched';
    },
    () => 'unwatched',
  );

  const toggle = useCallback(() => toggleWatchlistId(id), [id]);

  return { status, toggle, limit: MAX_ITEMS };
}

export function useWatchlist() {
  const ids = useSyncExternalStore(subscribe, read, getServerSnapshot);
  return { ids };
}
