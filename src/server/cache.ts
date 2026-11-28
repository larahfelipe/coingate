export const CACHE_LIFE = {
  live: { stale: 30, revalidate: 60, expire: 600 },
  frequent: { stale: 60, revalidate: 300, expire: 3_600 },
  slow: { stale: 300, revalidate: 3_600, expire: 86_400 },
} as const satisfies Record<
  string,
  { stale: number; revalidate: number; expire: number }
>;
