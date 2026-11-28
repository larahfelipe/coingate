import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const oldestFetch = (items: readonly { fetchedAt: number }[]) =>
  items.length ? Math.min(...items.map((item) => item.fetchedAt)) : null;
