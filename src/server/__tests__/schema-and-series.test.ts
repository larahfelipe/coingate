import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addressParam,
  chainParam,
  htmlToText,
  safeHttpsUrl,
  safeUrl,
  safeUrls,
  slugParam,
} from '../schema';
import { toTimeSeries } from '../series';

describe('schema validation and sanitization', () => {
  it('filters unsafe URL protocols', () => {
    assert.equal(
      safeUrl('https://example.com/path'),
      'https://example.com/path',
    );
    assert.equal(safeUrl('http://example.com'), 'http://example.com/');
    assert.equal(safeUrl('https://user:pass@example.com'), null);
    assert.equal(safeHttpsUrl('http://example.com/logo.png'), null);
    assert.equal(
      safeHttpsUrl('https://example.com/logo.png'),
      'https://example.com/logo.png',
    );
    assert.equal(safeUrl('javascript:alert(1)'), null);
    assert.equal(safeUrl('data:text/html,<script>'), null);
    assert.deepEqual(
      safeUrls(['https://a.com', 'javascript:void(0)', 'https://a.com']),
      ['https://a.com/'],
    );
  });

  it('converts HTML to text and leaves malformed numeric entities untouched', () => {
    assert.equal(
      htmlToText('<p>Hello &amp; <b>world</b><br/>Line &#65; &#x42;</p>'),
      'Hello & world\nLine A B',
    );
    // Must not parse "12ab" as decimal 12 (form feed)
    assert.equal(htmlToText('Test &#12ab; ok'), 'Test &#12ab; ok');
    assert.equal(htmlToText('Out &#99999999; range'), 'Out &#99999999; range');
  });

  it('validates slug, chain, and address route parameters strictly', () => {
    assert.equal(slugParam.safeParse('bitcoin').success, true);
    assert.equal(slugParam.safeParse('..').success, false);
    assert.equal(slugParam.safeParse('a/b').success, false);

    assert.equal(chainParam.safeParse('Arbitrum').success, true);
    assert.equal(chainParam.safeParse('OP Mainnet').success, true);
    assert.equal(chainParam.safeParse('.').success, false);
    assert.equal(chainParam.safeParse('..').success, false);

    assert.equal(
      addressParam.safeParse('0x1234567890abcdef1234567890abcdef12345678')
        .success,
      true,
    );
    assert.equal(
      addressParam.safeParse('So11111111111111111111111111111111111111112')
        .success,
      true,
    );
    assert.equal(addressParam.safeParse('0x1::coin::APT').success, true);
    assert.equal(addressParam.safeParse('bad\x00addr').success, false);
    assert.equal(addressParam.safeParse('bad/addr').success, false);
    assert.equal(addressParam.safeParse('..').success, false);
  });

  it('deduplicates and sorts time series points cleanly', () => {
    const result = toTimeSeries([
      [300, 3],
      [100, 1],
      [200, null],
      [100, 1.5],
      [400, Number.NaN],
      [9e15, 99],
    ]);
    assert.deepEqual(result, [
      { time: 100, value: 1.5 },
      { time: 300, value: 3 },
    ]);
  });
});
