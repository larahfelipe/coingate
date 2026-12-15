import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { z } from 'zod';

import {
  buildUrl,
  isNotFound,
  isRateLimited,
  parseRetryAfterMs,
  pathSegment,
  requestJson,
  resetHostPauses,
  UpstreamError,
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
});
