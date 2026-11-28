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
  .regex(/^[\p{L}\p{N} .()&'_-]+$/u);

export const addressParam = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^\s/\\?#%]+$/, 'Invalid address')
  .refine((value) => value !== '.' && value !== '..', 'Invalid address');

export const safeUrl = (value: string | null | undefined) => {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null;
  } catch {
    return null;
  }
};

export const safeUrls = (
  values: (string | null | undefined)[] | null | undefined,
) => [...new Set((values ?? []).map(safeUrl).filter((url) => url !== null))];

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
    .replace(/&(#x?[\da-f]+|\w+);/gi, (entity, code: string) => {
      if (code.startsWith('#')) {
        const point =
          code[1]?.toLowerCase() === 'x'
            ? Number.parseInt(code.slice(2), 16)
            : Number.parseInt(code.slice(1), 10);
        return Number.isInteger(point) && point >= 0 && point <= 0x10ffff
          ? String.fromCodePoint(point)
          : entity;
      }
      return HTML_ENTITIES[code.toLowerCase()] ?? entity;
    })
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
