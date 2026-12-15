import { z } from 'zod';

type DataSource = 'CoinGecko' | 'GeckoTerminal' | 'DefiLlama' | 'RPC';

export class UpstreamError extends Error {
  readonly source: DataSource;
  readonly status: number | undefined;
  readonly retryAfterSeconds: number | undefined;

  constructor(
    source: DataSource,
    message: string,
    options: {
      status?: number;
      retryAfterSeconds?: number;
      cause?: unknown;
    } = {},
  ) {
    super(`${source}: ${message}`, { cause: options.cause });
    this.name = 'UpstreamError';
    this.source = source;
    this.status = options.status;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export const isNotFound = (error: unknown) =>
  error instanceof UpstreamError && error.status === 404;

export const isRateLimited = (error: unknown) =>
  error instanceof UpstreamError && error.status === 429;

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
const MAX_RATE_LIMIT_PAUSE_MS = 300_000;

// The free API tiers count calls per minute, so retrying a 429 after a short
// backoff fails again. Requests to that host pause until its Retry-After, or
// for a minute without one, instead of sending calls that would be refused.
const pausedUntil = new Map<string, number>();

export const resetHostPauses = () => pausedUntil.clear();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const jitter = () => Math.random() * 250;

const backoffDelay = (attempt: number) =>
  Math.min(500 * 2 ** attempt + jitter(), MAX_RETRY_DELAY_MS);

export const parseRetryAfterMs = (
  headerValue: string | null | undefined,
  now = Date.now(),
): number | null => {
  const value = headerValue?.trim();
  if (!value) return null;

  let ms: number;
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    ms = Number(value) * 1_000;
  } else {
    const timestamp = Date.parse(value);
    if (!Number.isFinite(timestamp)) return null;
    ms = timestamp - now;
  }

  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.min(ms, MAX_RATE_LIMIT_PAUSE_MS);
};

const pauseHost = (source: DataSource, origin: string, ms: number) => {
  const clamped = Math.min(Math.max(ms, 1_000), MAX_RATE_LIMIT_PAUSE_MS);
  const until = Date.now() + clamped;
  if (until <= (pausedUntil.get(origin) ?? 0))
    return Math.ceil(clamped / 1_000);
  pausedUntil.set(origin, until);
  const seconds = Math.ceil(clamped / 1_000);
  console.warn(
    `${source}: rate limited, pausing requests to ${origin} for ${seconds}s`,
  );
  return seconds;
};

export const buildUrl = (
  baseUrl: string,
  path: string,
  query?: RequestOptions['query'],
) => {
  const url = new URL(baseUrl);
  if (path) {
    const basePath = url.pathname.replace(/\/$/, '');
    const nextPath = path.replace(/^\//, '');
    url.pathname = `${basePath}/${nextPath}`;
  }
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

const isTimeoutError = (cause: unknown) =>
  cause instanceof DOMException && cause.name === 'TimeoutError';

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
  // Cap retries for slow endpoints so timeouts cannot cascade past proxy limits.
  const effectiveRetries = timeoutMs >= 20_000 ? Math.min(retries, 1) : retries;

  for (let attempt = 0; ; attempt++) {
    const now = Date.now();
    const resumeAt = pausedUntil.get(url.origin);
    if (resumeAt !== undefined) {
      if (resumeAt > now) {
        const retryAfterSeconds = Math.ceil((resumeAt - now) / 1_000);
        throw new UpstreamError(
          source,
          `${target} was not requested while rate limited, ${retryAfterSeconds}s left`,
          { status: 429, retryAfterSeconds },
        );
      }
      pausedUntil.delete(url.origin);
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
      const canRetry =
        attempt < effectiveRetries && (!isTimeoutError(cause) || attempt === 0);
      if (canRetry) {
        await sleep(backoffDelay(attempt));
        continue;
      }
      throw new UpstreamError(source, `request to ${target} failed`, {
        cause,
      });
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      const retryAfter = parseRetryAfterMs(response.headers.get('retry-after'));

      if (response.status === 429) {
        if (
          retryAfter !== null &&
          retryAfter <= MAX_RETRY_DELAY_MS &&
          attempt < effectiveRetries
        ) {
          await sleep(retryAfter + jitter());
          continue;
        }
        const retryAfterSeconds = pauseHost(
          source,
          url.origin,
          retryAfter ?? RATE_LIMIT_PAUSE_MS,
        );
        throw new UpstreamError(source, `${target} responded with HTTP 429`, {
          status: 429,
          retryAfterSeconds,
        });
      }

      if (
        RETRYABLE_STATUSES.has(response.status) &&
        attempt < effectiveRetries
      ) {
        await sleep(
          Math.min(
            retryAfter !== null ? retryAfter + jitter() : backoffDelay(attempt),
            MAX_RETRY_DELAY_MS,
          ),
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
