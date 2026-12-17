export const CACHE_LIFE = {
  live: { stale: 60, revalidate: 120, expire: 600 },
  frequent: { stale: 120, revalidate: 600, expire: 3_600 },
  slow: { stale: 300, revalidate: 3_600, expire: 86_400 },
} as const satisfies Record<
  string,
  { stale: number; revalidate: number; expire: number }
>;
