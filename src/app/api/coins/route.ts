import { type NextRequest } from 'next/server';

import { z } from 'zod';

import { getMarkets, isKnownCategory } from '@/server/coingecko/api';
import {
  badRequest,
  CACHE_CONTROL,
  json,
  jsonError,
  rateLimit,
  upstreamFailure,
} from '@/server/route';
import { slugParam } from '@/server/schema';

const RATE_LIMIT = { limit: 120, windowMs: 60_000 };

const querySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(200).optional(),
    category: slugParam.optional(),
    ids: z
      .string()
      .max(4_096, 'Too many coin IDs')
      .optional()
      .transform((value) => {
        if (value === undefined) return undefined;
        return [
          ...new Set(
            value
              .split(',')
              .map((id) => id.trim().toLowerCase())
              .filter(Boolean),
          ),
        ].sort();
      })
      .pipe(
        z
          .array(slugParam)
          .min(1, 'At least one coin ID is required')
          .max(100)
          .optional(),
      ),
  })
  .refine(
    (data) => !(data.ids && (data.category || data.page !== undefined)),
    'Cannot combine ids with category or page',
  );

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, 'coins', RATE_LIMIT);
  if (limited) return limited;

  const params = request.nextUrl.searchParams;
  const rawPage = params.get('page');
  const rawCategory = params.get('category');
  const rawIds = params.get('ids');
  const query = querySchema.safeParse({
    page: rawPage !== null && rawPage !== '' ? rawPage : undefined,
    category:
      rawCategory !== null && rawCategory !== ''
        ? rawCategory.toLowerCase()
        : undefined,
    ids: rawIds !== null ? rawIds : undefined,
  });
  if (!query.success) return badRequest(query.error);

  try {
    const { ids, category, page = 1 } = query.data;
    if (category && !(await isKnownCategory(category))) {
      return jsonError(404, 'Category not found.');
    }
    return json(
      await getMarkets(
        ids ? { ids, perPage: ids.length, page: 1 } : { page, category },
      ),
      {
        cacheControl: ids ? CACHE_CONTROL.privateLive : CACHE_CONTROL.live,
      },
    );
  } catch (error) {
    return upstreamFailure(error);
  }
}
