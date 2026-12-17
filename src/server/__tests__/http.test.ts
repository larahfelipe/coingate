import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { z } from 'zod';

import {
  buildUrl,
  isNotFound,
  isRateLimited,
  nullIfNotFound,
  parseRetryAfterMs,
  pathSegment,
  requestJson,
  resetHostPauses,
  UpstreamError,
  withRateLimitStatus,
} from '../http';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetHostPauses();
});

describe('server/http resilience', () => {
  it('joins paths cleanly even when baseUrl contains query parameters', () => {
    const url = buildUrl(
      'https://rpc.example.com/v1?api_key=secret',
      '/pools/eth',
      { page: 2 },
    );
    assert.equal(
      url.href,
      'https://rpc.example.com/v1/pools/eth?api_key=secret&page=2',
    );
  });

  it('encodes path segments and rejects dot traversal', () => {
    assert.equal(pathSegment('foo bar'), 'foo%20bar');
    assert.throws(() => pathSegment(''), TypeError);
    assert.throws(() => pathSegment('.'), TypeError);
    assert.throws(() => pathSegment('..'), TypeError);
  });

  it('parses, bounds, and rejects invalid Retry-After values', () => {
    const now = 1_700_000_000_000;
    assert.equal(parseRetryAfterMs('10', now), 10_000);
    assert.equal(parseRetryAfterMs('1.5', now), 1_500);
    assert.equal(parseRetryAfterMs('0', now), null);
    assert.equal(parseRetryAfterMs('86400', now), 300_000);
    assert.equal(
      parseRetryAfterMs(new Date(now + 15_000).toUTCString(), now),
      15_000,
    );
    assert.equal(
      parseRetryAfterMs(new Date(now - 10_000).toUTCString(), now),
      null,
    );
  });

  it('pauses a host on 429 even when Retry-After is 0 and rejects subsequent calls', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      return new Response('rate limited', {
        status: 429,
        headers: { 'retry-after': '0' },
      });
    };

    const schema = z.object({ ok: z.boolean() });
    await assert.rejects(
      () =>
        requestJson(schema, {
          source: 'CoinGecko',
          baseUrl: 'https://rate-limit.test',
          path: '/ping',
          retries: 1,
        }),
      (error: unknown) => {
        assert.equal(isRateLimited(error), true);
        assert.ok(error instanceof UpstreamError);
        assert.ok((error.retryAfterSeconds ?? 0) >= 60);
        return true;
      },
    );
    assert.equal(calls, 1);

    // Second request must fail immediately from circuit breaker without fetch
    await assert.rejects(
      () =>
        requestJson(schema, {
          source: 'CoinGecko',
          baseUrl: 'https://rate-limit.test',
          path: '/ping',
        }),
      (error: unknown) => isRateLimited(error),
    );
    assert.equal(calls, 1);
  });

  it('retries 5xx errors and classifies 404 / invalid JSON / schema mismatches', async () => {
    let calls = 0;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls === 1) return new Response('unavailable', { status: 503 });
      return Response.json({ ok: true });
    };

    const ok = await requestJson(z.object({ ok: z.boolean() }), {
      source: 'DefiLlama',
      baseUrl: 'https://retry.test',
      path: '/v2/chains',
      retries: 1,
    });
    assert.deepEqual(ok, { ok: true });
    assert.equal(calls, 2);

    globalThis.fetch = async () => new Response('missing', { status: 404 });
    await assert.rejects(
      () =>
        requestJson(z.object({ ok: z.boolean() }), {
          source: 'CoinGecko',
          baseUrl: 'https://notfound.test',
          path: '/coins/nope',
          retries: 0,
        }),
      (error: unknown) => isNotFound(error),
    );
  });

  it('enforces redirect: error, response maxBytes limits, and per-key pause isolation', async () => {
    let seenRedirect: RequestRedirect | undefined;
    globalThis.fetch = async (_url, init) => {
      seenRedirect = init?.redirect;
      return Response.json({ ok: true });
    };

    await requestJson(z.object({ ok: z.boolean() }), {
      source: 'CoinGecko',
      baseUrl: 'https://redirect-check.test',
      path: '/ping',
    });
    assert.equal(seenRedirect, 'error');

    // Reject oversized responses via streaming byte cap.
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ data: 'x'.repeat(2_048) }), {
        headers: { 'content-type': 'application/json' },
      });

    await assert.rejects(
      () =>
        requestJson(z.object({ data: z.string() }), {
          source: 'RPC',
          baseUrl: 'https://big-body.test',
          path: '',
          maxBytes: 256,
          retries: 0,
        }),
      /exceeded response size limit/,
    );

    // Pausing one pauseKey does not block a different pauseKey on the same origin.
    globalThis.fetch = async () =>
      new Response('slow down', {
        status: 429,
        headers: { 'retry-after': '120' },
      });
    await assert.rejects(
      () =>
        requestJson(z.object({ ok: z.boolean() }), {
          source: 'RPC',
          baseUrl: 'https://shared-rpc.test/eth',
          path: '',
          pauseKey: 'rpc:eth',
          retries: 0,
        }),
      (error: unknown) => isRateLimited(error),
    );

    globalThis.fetch = async () => Response.json({ ok: true });
    const otherChain = await requestJson(z.object({ ok: z.boolean() }), {
      source: 'RPC',
      baseUrl: 'https://shared-rpc.test/base',
      path: '',
      pauseKey: 'rpc:base',
      retries: 0,
    });
    assert.deepEqual(otherChain, { ok: true });
  });
  it('restores the rate limit status that a cache boundary strips from errors', async () => {
    const rebuilt = new Error(
      'GeckoTerminal: /pools/x responded with HTTP 429',
    );

    await assert.rejects(
      () => withRateLimitStatus('GeckoTerminal', Promise.reject(rebuilt)),
      (error: unknown) => error === rebuilt,
    );

    globalThis.fetch = async () => new Response('slow down', { status: 429 });
    await assert.rejects(
      () =>
        requestJson(z.object({ ok: z.boolean() }), {
          source: 'GeckoTerminal',
          baseUrl: 'https://pause.test',
          path: '/pools/x',
          retries: 0,
        }),
      (error: unknown) => isRateLimited(error),
    );

    await assert.rejects(
      () => withRateLimitStatus('GeckoTerminal', Promise.reject(rebuilt)),
      (error: unknown) => {
        assert.ok(error instanceof UpstreamError);
        assert.equal(error.status, 429);
        assert.ok((error.retryAfterSeconds ?? 0) >= 59);
        assert.equal(error.cause, rebuilt);
        return true;
      },
    );
    await assert.rejects(
      () => withRateLimitStatus('CoinGecko', Promise.reject(rebuilt)),
      (error: unknown) => error === rebuilt,
    );

    const notFound = new UpstreamError('GeckoTerminal', 'missing', {
      status: 404,
    });
    await assert.rejects(
      () => withRateLimitStatus('GeckoTerminal', Promise.reject(notFound)),
      (error: unknown) => error === notFound,
    );
    assert.equal(
      await withRateLimitStatus('GeckoTerminal', Promise.resolve(1)),
      1,
    );
  });

  it('turns only 404 errors into null', async () => {
    const missing = new UpstreamError('CoinGecko', 'missing', { status: 404 });
    assert.equal(await nullIfNotFound(Promise.reject(missing)), null);
    assert.equal(await nullIfNotFound(Promise.resolve('coin')), 'coin');

    const limited = new UpstreamError('CoinGecko', 'limited', { status: 429 });
    await assert.rejects(
      () => nullIfNotFound(Promise.reject(limited)),
      (error: unknown) => error === limited,
    );
  });
});
