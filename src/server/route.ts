import { z } from 'zod';

import { UpstreamError } from './http';

export const json = <T>(data: T, init?: ResponseInit) =>
  Response.json(data, {
    ...init,
    headers: { 'cache-control': 'private, no-store', ...init?.headers },
  });

export const jsonError = (status: number, error: string) =>
  json({ error }, { status });

export const badRequest = (error: z.ZodError) =>
  jsonError(400, z.prettifyError(error).replace(/\n/g, ' '));

export const upstreamFailure = (error: unknown) => {
  console.error(error);
  if (error instanceof UpstreamError) {
    if (error.status === 404) return jsonError(404, 'Not found.');
    if (error.status === 429) {
      return jsonError(
        503,
        `${error.source} rate limit reached. Please retry shortly.`,
      );
    }
    return jsonError(502, `${error.source} is unavailable right now.`);
  }
  return jsonError(500, 'Unexpected server error.');
};
