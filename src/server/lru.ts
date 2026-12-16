type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

export type BoundedCache<T> = {
  get: (key: string) => T | undefined;
  set: (key: string, value: T) => void;
  getOrLoad: (key: string, loader: () => Promise<T>) => Promise<T>;
  clear: () => void;
  size: () => number;
};

export function createBoundedCache<T>({
  maxEntries,
  ttlMs,
}: {
  maxEntries: number;
  ttlMs: number;
}): BoundedCache<T> {
  const entries = new Map<string, CacheEntry<T>>();
  const inflight = new Map<string, Promise<T>>();

  const pruneExpired = (now: number) => {
    for (const [key, entry] of entries) {
      if (entry.expiresAt <= now) {
        entries.delete(key);
      }
    }
  };

  const write = (key: string, value: T, now: number) => {
    if (entries.has(key)) {
      entries.delete(key);
    } else if (entries.size >= maxEntries) {
      pruneExpired(now);
      while (entries.size >= maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        entries.delete(oldest);
      }
    }
    entries.set(key, { value, expiresAt: now + ttlMs });
  };

  const read = (key: string, now: number): T | undefined => {
    const cached = entries.get(key);
    if (!cached) return undefined;
    if (cached.expiresAt > now) {
      // Refresh LRU recency.
      entries.delete(key);
      entries.set(key, cached);
      return cached.value;
    }
    entries.delete(key);
    return undefined;
  };

  return {
    get(key) {
      return read(key, Date.now());
    },
    set(key, value) {
      write(key, value, Date.now());
    },
    async getOrLoad(key, loader) {
      const cached = read(key, Date.now());
      if (cached !== undefined) return cached;

      const pending = inflight.get(key);
      if (pending) return pending;

      const promise = loader()
        .then((value) => {
          write(key, value, Date.now());
          return value;
        })
        .finally(() => {
          inflight.delete(key);
        });

      inflight.set(key, promise);
      return promise;
    },
    clear() {
      entries.clear();
      inflight.clear();
    },
    size() {
      return entries.size;
    },
  };
}
