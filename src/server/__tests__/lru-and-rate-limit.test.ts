import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { createBoundedCache } from '../lru';
import { checkRateLimit, resetRateLimits } from '../rate-limit';

afterEach(() => {
  resetRateLimits();
});

describe('bounded LRU cache and API rate limiter', () => {
  it('evicts oldest entries, deduplicates in-flight loads, and does not cache failures', async () => {
    const cache = createBoundedCache<number>({ maxEntries: 2, ttlMs: 5_000 });
    let loads = 0;

    const [a, b] = await Promise.all([
      cache.getOrLoad('k1', async () => {
        loads += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return 10;
      }),
      cache.getOrLoad('k1', async () => {
        loads += 1;
        return 99;
      }),
    ]);
    assert.equal(a, 10);
    assert.equal(b, 10);
    assert.equal(loads, 1);

    cache.set('k2', 20);
    // Touch k1 so k2 becomes oldest.
    assert.equal(cache.get('k1'), 10);
    cache.set('k3', 30);
    assert.equal(cache.size(), 2);
    assert.equal(cache.get('k2'), undefined);
    assert.equal(cache.get('k1'), 10);
    assert.equal(cache.get('k3'), 30);

    await assert.rejects(() =>
      cache.getOrLoad('err', async () => {
        throw new Error('boom');
      }),
    );
    assert.equal(cache.get('err'), undefined);
  });

  it('enforces per-IP sliding window limits and resets after window expiry', () => {
    const reqA = {
      headers: new Headers({ 'x-forwarded-for': '203.0.113.10' }),
    };
    const reqB = {
      headers: new Headers({ 'x-forwarded-for': '203.0.113.11' }),
    };
    const config = { limit: 2, windowMs: 10_000 };
    const t0 = 1_700_000_000_000;

    assert.deepEqual(checkRateLimit(reqA, 'search', config, t0), {
      allowed: true,
    });
    assert.deepEqual(checkRateLimit(reqA, 'search', config, t0 + 1_000), {
      allowed: true,
    });

    const blocked = checkRateLimit(reqA, 'search', config, t0 + 2_000);
    assert.equal(blocked.allowed, false);
    if (!blocked.allowed) {
      assert.equal(blocked.retryAfterSeconds, 8);
    }

    // Independent IP and independent scope are unaffected.
    assert.deepEqual(checkRateLimit(reqB, 'search', config, t0 + 2_000), {
      allowed: true,
    });
    assert.deepEqual(checkRateLimit(reqA, 'coins', config, t0 + 2_000), {
      allowed: true,
    });

    // Window expiry restores quota.
    assert.deepEqual(checkRateLimit(reqA, 'search', config, t0 + 10_001), {
      allowed: true,
    });
  });
});
