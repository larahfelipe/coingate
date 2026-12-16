import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  estimatedDailyFees,
  estimatedFeeApr,
  feeRateOf,
} from '@/features/pools/pool-metrics';
import {
  canonicalUrlKey,
  downsampleSparkline,
  isAddressLike,
  normalizeSocialUrl,
  toCoinDetail,
} from '@/server/coingecko/mappers';
import { coinDetailSchema } from '@/server/coingecko/schemas';
import {
  changeSince,
  DAY_SECONDS,
  extractChainTvls,
} from '@/server/defillama/mappers';
import { stripPrefix, toPoolTrades } from '@/server/geckoterminal/mappers';
import { feeFromPoolName } from '@/server/geckoterminal/pool-fee';

describe('domain mappers and pool metrics', () => {
  it('parses fee tiers from pool names strictly and guards pool metrics', () => {
    assert.equal(feeFromPoolName('WETH / USDC 0.05%', 'WETH', 'USDC'), 0.05);
    assert.equal(feeFromPoolName('WETH / USDC 15%', 'WETH', 'USDC'), null);
    assert.equal(
      feeFromPoolName('WETH / USDC / DAI 0.3%', 'WETH', 'USDC'),
      null,
    );

    assert.equal(feeRateOf({ feePercentage: 0.3 }), 0.003);
    assert.equal(feeRateOf({ feePercentage: -0.3 }), null);
    assert.equal(estimatedDailyFees(-100, 0.003), null);
    assert.equal(estimatedFeeApr(100, 0), null);
    assert.equal(estimatedFeeApr(100, 36_500), 100);
  });

  it('normalizes social handles, detects base58 addresses, and handles unvoted CoinGecko sentiment', () => {
    assert.equal(
      normalizeSocialUrl('@bitcoin', 'https://x.com'),
      'https://x.com/bitcoin',
    );
    assert.equal(
      normalizeSocialUrl('https://x.com/ethereum', 'https://x.com'),
      'https://x.com/ethereum',
    );
    assert.equal(
      canonicalUrlKey('https://www.twitter.com/ethereum/'),
      canonicalUrlKey('https://x.com/ethereum'),
    );

    assert.equal(
      isAddressLike('So11111111111111111111111111111111111111112'),
      true,
    );
    assert.equal(isAddressLike('USDC'), false);

    const parsed = coinDetailSchema.parse({
      id: 'test-coin',
      symbol: 'tst',
      name: 'Test Coin',
      sentiment_votes_up_percentage: 0,
      sentiment_votes_down_percentage: 0,
      links: {
        twitter_screen_name: 'https://evil.example/phish',
        telegram_channel_identifier: 'https://evil.example/tg',
        subreddit_url: 'https://www.reddit.com',
        homepage: ['https://example.com', 'https://www.example.com/'],
      },
      market_data: {},
    });
    const detail = toCoinDetail(parsed);
    assert.equal(detail.sentimentUpPercentage, null);
    assert.equal(detail.links.twitter, null);
    assert.equal(detail.links.telegram, null);
    assert.equal(detail.links.reddit, null);
    assert.equal(detail.links.homepage.length, 1);

    const sampled = downsampleSparkline(
      Array.from({ length: 168 }, (_, index) => index + 1),
    );
    assert.equal(sampled.length, 48);
    assert.equal(sampled[0], 1);
    assert.equal(sampled.at(-1), 168);
  });

  it('handles checksummed EVM addresses in stripPrefix and deduplicates trades', () => {
    assert.equal(
      stripPrefix(
        'polygon_pos_0x1234567890abcdef1234567890abcdef12345678',
        '0x1234567890AbCdEf1234567890aBcDeF12345678',
      ),
      'polygon_pos',
    );
    assert.equal(
      stripPrefix(
        '_0x1234567890abcdef1234567890abcdef12345678',
        '0x1234567890abcdef1234567890abcdef12345678',
      ),
      null,
    );

    const trades = toPoolTrades([
      {
        id: 't1',
        attributes: {
          kind: 'buy',
          tx_hash: '0x1',
          tx_from_address: '0xa',
          block_timestamp: '2026-01-01T00:00:00Z',
          from_token_amount: 100,
          to_token_amount: 1,
          price_from_in_usd: 1,
          price_to_in_usd: 100,
          volume_in_usd: 100,
        },
      },
      {
        id: 't1',
        attributes: {
          kind: 'buy',
          tx_hash: '0x1',
          tx_from_address: '0xa',
          block_timestamp: '2026-01-01T00:00:00Z',
          from_token_amount: 100,
          to_token_amount: 1,
          price_from_in_usd: 1,
          price_to_in_usd: 100,
          volume_in_usd: 100,
        },
      },
    ]);
    assert.equal(trades.length, 1);
  });

  it('strips composite DefiLlama chainTvls keys and guards changeSince', () => {
    assert.deepEqual(
      extractChainTvls({
        Ethereum: 1_000,
        'Ethereum-staking': 500,
        borrowed: 200,
        Arbitrum: 300,
        Empty: 0,
      }),
      { ethereum: 1_000, arbitrum: 300 },
    );

    assert.equal(
      changeSince(
        [
          { time: 0, value: 100 },
          { time: DAY_SECONDS, value: 120 },
        ],
        DAY_SECONDS,
      ),
      20,
    );
    assert.equal(
      changeSince(
        [
          { time: 0, value: 0 },
          { time: DAY_SECONDS, value: 120 },
        ],
        DAY_SECONDS,
      ),
      null,
    );
  });
});
