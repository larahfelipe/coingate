'use client';

import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'coingate:watchlist:coins';
const MAX_ITEMS = 100;
// Matches /api/coins?ids=... max query length so the watchlist never exceeds
// the server's accepted parameter limit.
const MAX_JOINED_BYTES = 4_096;
const VALID_ID = /^[\w.-]{1,128}$/;
const EMPTY: readonly string[] = [];

export const isValidWatchlistId = (value: unknown): value is string =>
  typeof value === 'string' &&
  VALID_ID.test(value) &&
  value !== '.' &&
  value !== '..';

const joinedLengthWith = (ids: readonly string[], next: string) =>
  ids.reduce((sum, item) => sum + item.length, 0) +
  (ids.length > 0 ? ids.length : 0) +
  next.length;

export const parseWatchlistIds = (raw: string | null): readonly string[] => {
  if (!raw) return EMPTY;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return EMPTY;

    const seen = new Set<string>();
    const ids: string[] = [];
    let bytes = 0;

    for (const item of value) {
      if (!isValidWatchlistId(item)) continue;
      const normalized = item.toLowerCase();
      if (seen.has(normalized)) continue;
      const nextBytes = bytes + (ids.length > 0 ? 1 : 0) + normalized.length;
      if (ids.length >= MAX_ITEMS || nextBytes > MAX_JOINED_BYTES) break;
      seen.add(normalized);
      ids.push(normalized);
      bytes = nextBytes;
    }

    return ids.length ? ids : EMPTY;
  } catch {
    return EMPTY;
  }
};

const listeners = new Set<() => void>();
const notifyAll = () => listeners.forEach((notify) => notify());
let storageFailed = false;
let cache: { raw: string | null; ids: readonly string[] } = {
  raw: null,
  ids: EMPTY,
};

const read = () => {
  if (storageFailed) return cache.ids;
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
    storageFailed = false;
  } catch {
    // Keep the session updated in memory even if storage is full or blocked.
    storageFailed = true;
  }
  cache = { raw, ids };
  notifyAll();
};

const onStorage = (event: StorageEvent) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    storageFailed = false;
    notifyAll();
  }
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

const canAddWatchlistId = (current: readonly string[], normalized: string) =>
  current.length < MAX_ITEMS &&
  joinedLengthWith(current, normalized) <= MAX_JOINED_BYTES;

const toggleWatchlistId = (id: string) => {
  if (!isValidWatchlistId(id)) return;
  const normalized = id.toLowerCase();
  const current = read();
  if (current.includes(normalized)) {
    write(current.filter((existing) => existing !== normalized));
  } else if (canAddWatchlistId(current, normalized)) {
    write([...current, normalized]);
  }
};

type WatchlistItemStatus = 'watched' | 'unwatched' | 'full';

export function useWatchlistStatus(id: string): {
  status: WatchlistItemStatus;
  toggle: () => void;
  limit: number;
} {
  const normalized = id.toLowerCase();
  const status = useSyncExternalStore<WatchlistItemStatus>(
    subscribe,
    () => {
      const current = read();
      if (current.includes(normalized)) return 'watched';
      return canAddWatchlistId(current, normalized) ? 'unwatched' : 'full';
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
