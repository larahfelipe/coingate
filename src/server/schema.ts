import { z } from 'zod';

const toFiniteNumber = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const nullableNumber = z
  .number()
  .nullish()
  .transform((value) => toFiniteNumber(value));

export const decimal = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((value) => toFiniteNumber(value));

export const nullableString = z
  .string()
  .nullish()
  .transform((value) => value?.trim() || null);

export const usdValue = z
  .object({ usd: nullableNumber })
  .nullish()
  .transform((value) => value?.usd ?? null);

export const usdDate = z
  .object({ usd: nullableString })
  .nullish()
  .transform((value) => value?.usd ?? null);

export const slugParam = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[\w.-]+$/, 'Invalid identifier')
  .refine((value) => value !== '.' && value !== '..', 'Invalid identifier');

export const chainParam = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[\p{L}\p{N} .()&'_-]+$/u, 'Invalid chain')
  .refine((value) => value !== '.' && value !== '..', 'Invalid chain');

export const addressParam = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\x21-\x7e]+$/, 'Invalid address')
  .refine(
    (value) => !/[\\/?#%]/.test(value) && value !== '.' && value !== '..',
    'Invalid address',
  );

export const safeUrl = (value: string | null | undefined) => {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.username || url.password) return null;
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null;
  } catch {
    return null;
  }
};

export const safeHttpsUrl = (value: string | null | undefined) => {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.username || url.password) return null;
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

export const safeUrls = (
  values: (string | null | undefined)[] | null | undefined,
) => [...new Set((values ?? []).map(safeUrl).filter((url) => url !== null))];

export const safeHttpsUrls = (
  values: (string | null | undefined)[] | null | undefined,
) => [
  ...new Set((values ?? []).map(safeHttpsUrl).filter((url) => url !== null)),
];

const HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export const htmlToText = (html: string | null | undefined) =>
  (html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(
      /&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,
      (entity, hex?: string, dec?: string, named?: string) => {
        if (hex !== undefined || dec !== undefined) {
          const point =
            hex !== undefined
              ? Number.parseInt(hex, 16)
              : Number.parseInt(dec!, 10);
          return Number.isInteger(point) && point >= 0 && point <= 0x10ffff
            ? String.fromCodePoint(point)
            : entity;
        }
        return named ? (HTML_ENTITIES[named.toLowerCase()] ?? entity) : entity;
      },
    )
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
