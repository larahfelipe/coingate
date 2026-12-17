import { io } from 'next/cache';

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
  pauseKey?: string;
  maxBytes?: number;
  timeoutMs?: number;
  retries?: number;
};

const RETRYABLE_STATUSES = new Set([408, 425, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 4_000;
const RATE_LIMIT_PAUSE_MS = 60_000;
const MAX_RATE_LIMIT_PAUSE_MS = 300_000;
const DEFAULT_MAX_BYTES = 4 * 1024 * 1024;

// The free API tiers count calls per minute, so retrying a 429 after a short
// backoff fails again. Requests to that host pause until its Retry-After, or
// for a minute without one, instead of sending calls that would be refused.
const pausedUntil = new Map<string, { source: DataSource; until: number }>();

export const resetHostPauses = () => pausedUntil.clear();

const pausedSeconds = (source: DataSource, now = Date.now()) => {
  let until = 0;
  for (const pause of pausedUntil.values()) {
    if (pause.source === source) until = Math.max(until, pause.until);
  }
  return until > now ? Math.ceil((until - now) / 1_000) : 0;
};

// Errors thrown inside a "use cache" function reach the caller as plain errors,
// without their class or status. So cached functions return null for a 404, and
// a 429 is recognised by its host pause, which outlives that boundary.
export const nullIfNotFound = <T>(pending: Promise<T>): Promise<T | null> =>
  pending.catch((error: unknown) => {
    if (isNotFound(error)) return null;
    throw error;
  });

export async function withRateLimitStatus<T>(
  source: DataSource,
  cached: Promise<T>,
): Promise<T> {
  try {
    return await cached;
  } catch (error) {
    if (error instanceof UpstreamError) throw error;
    // Next rejects clock reads while prerendering, so this waits for the request.
    await io();
    const retryAfterSeconds = pausedSeconds(source);
    if (!retryAfterSeconds) throw error;
    throw new UpstreamError(
      source,
      `rate limited, ${retryAfterSeconds}s left`,
      { status: 429, retryAfterSeconds, cause: error },
    );
  }
}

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

const pauseHost = (
  source: DataSource,
  key: string,
  displayTarget: string,
  ms: number,
) => {
  const now = Date.now();
  const clamped = Math.min(Math.max(ms, 1_000), MAX_RATE_LIMIT_PAUSE_MS);
  const until = now + clamped;
  const existing = pausedUntil.get(key)?.until ?? 0;
  if (until <= existing) {
    return Math.max(1, Math.ceil((existing - now) / 1_000));
  }
  pausedUntil.set(key, { source, until });
  const seconds = Math.ceil(clamped / 1_000);
  console.warn(
    `${source}: rate limited, pausing requests to ${displayTarget} for ${seconds}s`,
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

const isConfigTypeError = (cause: unknown) =>
  cause instanceof TypeError &&
  cause.message !== 'fetch failed' &&
  cause.cause === undefined;

const sanitizeCause = (cause: unknown): Error | undefined => {
  if (!cause || typeof cause !== 'object') return undefined;
  const record = cause as {
    name?: unknown;
    code?: unknown;
    cause?: { code?: unknown; name?: unknown };
  };
  const name = typeof record.name === 'string' ? record.name : 'Error';
  const code =
    typeof record.code === 'string'
      ? record.code
      : typeof record.cause?.code === 'string'
        ? record.cause.code
        : undefined;
  const summary = code ? `${name} (${code})` : name;
  return new Error(summary);
};

class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Response exceeded ${maxBytes} byte limit`);
    this.name = 'PayloadTooLargeError';
  }
}

async function readBoundedText(
  response: Response,
  maxBytes: number,
): Promise<string> {
  const contentLength = response.headers.get('content-length');
  if (contentLength && /^\d+$/.test(contentLength.trim())) {
    const declared = Number(contentLength.trim());
    if (declared > maxBytes) {
      await response.body?.cancel().catch(() => {});
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let output = '';

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new PayloadTooLargeError(maxBytes);
      }
      output += decoder.decode(value, { stream: true });
    }
    output += decoder.decode();
    return output;
  } finally {
    reader.releaseLock();
  }
}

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
    pauseKey,
    maxBytes = DEFAULT_MAX_BYTES,
    timeoutMs = 12_000,
    retries = 2,
  }: RequestOptions,
): Promise<z.output<TSchema>> {
  const url = buildUrl(baseUrl, path, query);
  const target = label ?? (source === 'RPC' ? 'rpc' : url.pathname);
  const effectivePauseKey = pauseKey ?? url.origin;
  const pauseDisplay = source === 'RPC' ? effectivePauseKey : url.origin;
  // Cap retries for slow endpoints so timeouts cannot cascade past proxy limits.
  const effectiveRetries = timeoutMs >= 20_000 ? Math.min(retries, 1) : retries;

  for (let attempt = 0; ; attempt++) {
    const now = Date.now();
    const resumeAt = pausedUntil.get(effectivePauseKey)?.until;
    if (resumeAt !== undefined) {
      if (resumeAt > now) {
        const retryAfterSeconds = Math.ceil((resumeAt - now) / 1_000);
        throw new UpstreamError(
          source,
          `${target} was not requested while rate limited, ${retryAfterSeconds}s left`,
          { status: 429, retryAfterSeconds },
        );
      }
      pausedUntil.delete(effectivePauseKey);
    }

    let response: Response;

    try {
      response = await fetch(url, {
        method: body === undefined ? 'GET' : 'POST',
        redirect: 'error',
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
        !isConfigTypeError(cause) &&
        attempt < effectiveRetries &&
        (!isTimeoutError(cause) || attempt === 0);
      if (canRetry) {
        await sleep(backoffDelay(attempt));
        continue;
      }
      throw new UpstreamError(source, `request to ${target} failed`, {
        cause: sanitizeCause(cause),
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
          effectivePauseKey,
          pauseDisplay,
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

    let text: string;
    try {
      text = await readBoundedText(response, maxBytes);
    } catch (cause) {
      if (cause instanceof PayloadTooLargeError) {
        throw new UpstreamError(
          source,
          `${target} exceeded response size limit`,
        );
      }
      const canRetry =
        attempt < effectiveRetries && (!isTimeoutError(cause) || attempt === 0);
      if (canRetry) {
        await sleep(backoffDelay(attempt));
        continue;
      }
      throw new UpstreamError(
        source,
        `reading response from ${target} failed`,
        {
          cause: sanitizeCause(cause),
        },
      );
    }

    let payload: unknown;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new UpstreamError(source, `${target} returned invalid JSON`);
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
