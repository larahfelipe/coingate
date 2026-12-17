import { twMerge } from 'tailwind-merge';

export const cn = twMerge;

export const oldestFetch = (items: readonly { fetchedAt: number }[]) =>
  items.length ? Math.min(...items.map((item) => item.fetchedAt)) : null;
