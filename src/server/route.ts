import { type z } from 'zod';

import { UpstreamError } from './http';

export const CACHE_CONTROL = {
  noStore: 'private, no-store',
  live: 'public, max-age=30, s-maxage=60, stale-while-revalidate=300',
  frequent: 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
  slow: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
} as const;

export const json = <T>(
  data: T,
  init?: ResponseInit & { cacheControl?: string },
) => {
  const {
    cacheControl = CACHE_CONTROL.noStore,
    headers: initHeaders,
    ...rest
  } = init ?? {};
  const headers = new Headers(initHeaders);
  if (!headers.has('cache-control')) {
    headers.set('cache-control', cacheControl);
  }
  return Response.json(data, { ...rest, headers });
};

export const jsonError = (
  status: number,
  error: string,
  headers?: HeadersInit,
) => json({ error }, { status, headers });

export const badRequest = (error: z.ZodError) => {
  const message = error.issues[0]?.message ?? 'Invalid request parameters.';
  return jsonError(400, message);
};

export const upstreamFailure = (error: unknown) => {
  console.error(error);
  if (error instanceof UpstreamError) {
    if (error.status === 404) return jsonError(404, 'Not found.');
    if (error.status === 429) {
      return jsonError(
        503,
        `${error.source} rate limit reached. Please retry shortly.`,
        error.retryAfterSeconds
          ? { 'retry-after': String(error.retryAfterSeconds) }
          : undefined,
      );
    }
    return jsonError(502, `${error.source} is unavailable right now.`);
  }
  return jsonError(500, 'Unexpected server error.');
};
