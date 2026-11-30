import { z } from 'zod';

export type DataSource = 'CoinGecko' | 'GeckoTerminal' | 'DefiLlama' | 'RPC';

export class UpstreamError extends Error {
  readonly source: DataSource;
  readonly status: number | undefined;

  constructor(
    source: DataSource,
    message: string,
    options: { status?: number; cause?: unknown } = {},
  ) {
    super(`${source}: ${message}`, { cause: options.cause });
    this.name = 'UpstreamError';
    this.source = source;
    this.status = options.status;
  }
}

type QueryValue = string | number | boolean | null | undefined;

type RequestOptions = {
  source: DataSource;
  baseUrl: string;
  path: string;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  label?: string;
  timeoutMs?: number;
  retries?: number;
};

const RETRYABLE_STATUSES = new Set([408, 425, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 4_000;
const RATE_LIMIT_PAUSE_MS = 60_000;

// The free API tiers count calls per minute, so retrying a 429 after a short
// backoff fails again. Requests to that host pause until its Retry-After, or
// for a minute without one, instead of sending calls that would be refused.
const pausedUntil = new Map<string, number>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const backoffDelay = (attempt: number) =>
  Math.min(500 * 2 ** attempt + Math.random() * 250, MAX_RETRY_DELAY_MS);

const retryAfterMs = (response: Response) => {
  const value = response.headers.get('retry-after')?.trim();
  if (!value) return null;
  const ms = /^\d+$/.test(value)
    ? Number(value) * 1_000
    : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(ms, 0) : null;
};

const pauseHost = (source: DataSource, origin: string, ms: number) => {
  const until = Date.now() + ms;
  if (until <= (pausedUntil.get(origin) ?? 0)) return;
  pausedUntil.set(origin, until);
  console.warn(
    `${source}: rate limited, pausing requests to ${origin} for ${Math.ceil(ms / 1_000)}s`,
  );
};

const buildUrl = (
  baseUrl: string,
  path: string,
  query: RequestOptions['query'],
) => {
  const url = new URL(
    path ? `${baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}` : baseUrl,
  );
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
};

export const pathSegment = (value: string) => {
  if (!value || value === '.' || value === '..') {
    throw new TypeError(`Invalid path segment: "${value}"`);
  }
  return encodeURIComponent(value);
};

export async function requestJson<TSchema extends z.ZodType>(
  schema: TSchema,
  {
    source,
    baseUrl,
    path,
    query,
    headers,
    body,
    label,
    timeoutMs = 12_000,
    retries = 2,
  }: RequestOptions,
): Promise<z.output<TSchema>> {
  const url = buildUrl(baseUrl, path, query);
  const target = label ?? url.pathname;

  for (let attempt = 0; ; attempt++) {
    const resumeAt = pausedUntil.get(url.origin) ?? 0;
    if (resumeAt > Date.now()) {
      throw new UpstreamError(
        source,
        `${target} was not requested while rate limited, ${Math.ceil((resumeAt - Date.now()) / 1_000)}s left`,
        { status: 429 },
      );
    }

    let response: Response;

    try {
      response = await fetch(url, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          accept: 'application/json',
          ...(body !== undefined && { 'content-type': 'application/json' }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (cause) {
      if (attempt < retries) {
        await sleep(backoffDelay(attempt));
        continue;
      }
      throw new UpstreamError(source, `request to ${target} failed`, {
        cause,
      });
    }

    if (!response.ok) {
      await response.body?.cancel();
      const retryAfter = retryAfterMs(response);

      if (response.status === 429) {
        if (
          retryAfter !== null &&
          retryAfter <= MAX_RETRY_DELAY_MS &&
          attempt < retries
        ) {
          await sleep(retryAfter);
          continue;
        }
        pauseHost(source, url.origin, retryAfter ?? RATE_LIMIT_PAUSE_MS);
      } else if (RETRYABLE_STATUSES.has(response.status) && attempt < retries) {
        await sleep(
          Math.min(retryAfter ?? backoffDelay(attempt), MAX_RETRY_DELAY_MS),
        );
        continue;
      }

      throw new UpstreamError(
        source,
        `${target} responded with HTTP ${response.status}`,
        { status: response.status },
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch (cause) {
      throw new UpstreamError(source, `${target} returned invalid JSON`, {
        cause,
      });
    }

    const result = schema.safeParse(payload);
    if (!result.success) {
      throw new UpstreamError(
        source,
        `${target} returned an unexpected payload:\n${z.prettifyError(result.error)}`,
      );
    }
    return result.data;
  }
}
