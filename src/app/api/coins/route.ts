import { type NextRequest } from 'next/server';

import { z } from 'zod';

import { getMarkets } from '@/server/coingecko/api';
import {
  badRequest,
  CACHE_CONTROL,
  json,
  upstreamFailure,
} from '@/server/route';
import { slugParam } from '@/server/schema';

const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(200).default(1),
  category: slugParam.optional(),
  ids: z
    .string()
    .max(4_096, 'Too many coin IDs')
    .optional()
    .transform((value) => {
      const list = value
        ? [
            ...new Set(
              value
                .split(',')
                .map((id) => id.trim().toLowerCase())
                .filter(Boolean),
            ),
          ].sort()
        : [];
      return list.length ? list : undefined;
    })
    .pipe(z.array(slugParam).max(100).optional()),
});

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = querySchema.safeParse({
    page: params.get('page') || undefined,
    category: params.get('category') || undefined,
    ids: params.get('ids') || undefined,
  });
  if (!query.success) return badRequest(query.error);

  try {
    const { ids, ...rest } = query.data;
    return json(
      await getMarkets(ids ? { ids, perPage: ids.length, page: 1 } : rest),
      { cacheControl: CACHE_CONTROL.live },
    );
  } catch (error) {
    return upstreamFailure(error);
  }
}
