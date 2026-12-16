import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dexHref, parseDexParams } from '@/features/dex/dex-params';
import { poolsHref } from '@/features/pools/pool-links';
import { parsePoolsParams } from '@/features/pools/pools-params';
import { isValidWatchlistId, parseWatchlistIds } from '@/hooks/use-watchlist';
import {
  coinHref,
  defiHref,
  dexPoolHref,
  exchangeHref,
  lpPoolHref,
} from '@/lib/routes';

describe('URL params, routes, and watchlist parsing', () => {
  it('encodes all dynamic route segments safely', () => {
    assert.equal(coinHref('bit coin'), '/coins/bit%20coin');
    assert.equal(coinHref('..'), '/coins/%2e%2e');
    assert.equal(exchangeHref('gate.io'), '/exchanges/gate.io');
    assert.equal(
      dexPoolHref('aptos', '0x1::pool::APT'),
      '/dex/aptos/0x1%3A%3Apool%3A%3AAPT',
    );
    assert.equal(lpPoolHref('eth', '0xabc'), '/pools/eth/0xabc');
    assert.equal(defiHref('OP Mainnet'), '/defi?chain=OP%20Mainnet');
    assert.equal(defiHref(), '/defi');
  });

  it('parses DEX and Pools query params with safe defaults', () => {
    assert.deepEqual(parseDexParams({ tab: 'top' }), {
      network: undefined,
      tab: 'trending',
    });
    assert.deepEqual(parseDexParams({ network: 'ETH', tab: 'top' }), {
      network: 'eth',
      tab: 'top',
    });
    assert.equal(
      dexHref({ network: 'eth', tab: 'top' }),
      '/dex?network=eth&tab=top',
    );

    assert.deepEqual(parsePoolsParams({ page: '3', tvl: '1m' }), {
      network: undefined,
      page: 1,
      tvl: '1m',
    });
    assert.deepEqual(
      parsePoolsParams({ network: 'ETH', page: '3', tvl: '1m' }),
      { network: 'eth', page: 3, tvl: '1m' },
    );
    assert.equal(
      poolsHref({ network: 'eth', page: 2, tvl: 'any' }),
      '/pools?network=eth&page=2&tvl=any',
    );
  });

  it('validates, deduplicates, and caps watchlist IDs', () => {
    assert.equal(isValidWatchlistId('bitcoin'), true);
    assert.equal(isValidWatchlistId('..'), false);
    assert.equal(isValidWatchlistId('bad/id'), false);

    assert.deepEqual(
      parseWatchlistIds(
        JSON.stringify(['Bitcoin', 'ethereum', 'bitcoin', '..', 42]),
      ),
      ['bitcoin', 'ethereum'],
    );
    assert.deepEqual(parseWatchlistIds('{invalid-json'), []);

    const many = Array.from({ length: 150 }, (_, index) => `coin-${index}`);
    assert.equal(parseWatchlistIds(JSON.stringify(many)).length, 100);

    // Enforces 4,096-byte joined cap matching /api/coins?ids=...
    const longIds = Array.from(
      { length: 60 },
      (_, index) => `${'a'.repeat(110)}-${index}`,
    );
    const parsedLong = parseWatchlistIds(JSON.stringify(longIds));
    assert.ok(parsedLong.join(',').length <= 4_096);
    assert.ok(parsedLong.length < 60);
  });
});
