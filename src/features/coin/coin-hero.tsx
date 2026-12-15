import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { RangeBar } from '@/components/data/range-bar';
import { RelativeTime } from '@/components/data/relative-time';
import { TokenIcon } from '@/components/data/token-icon';
import { Badge } from '@/components/ui';
import { WatchlistButton } from '@/features/watchlist/watchlist-button';
import { formatPrice, isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type CoinDetail } from '@/types';

export function CoinHero({ coin }: { coin: CoinDetail }) {
  const { market } = coin;
  const change = isFiniteNumber(market.priceChange24hUsd)
    ? market.priceChange24hUsd
    : null;
  const formattedChange =
    change !== null ? formatPrice(Math.abs(change)) : null;
  const flatChange = change === 0 || formattedChange === '$0.00';
  const changeTone =
    change === null || flatChange
      ? 'text-muted-foreground'
      : change > 0
        ? 'text-up'
        : 'text-down';

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <div className="flex items-start gap-3">
        <TokenIcon
          src={coin.image}
          name={coin.name}
          size={36}
          className="mt-0.5"
        />

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <h1
            title={coin.name}
            className="min-w-0 truncate text-xl font-semibold tracking-tight"
          >
            {coin.name}
          </h1>

          <span className="text-sm font-medium text-muted-foreground">
            {coin.symbol}
          </span>

          {coin.rank !== null && (
            <Badge variant="secondary">
              <span className="sr-only">Market cap rank </span>

              {`#${coin.rank}`}
            </Badge>
          )}
        </div>

        <WatchlistButton
          id={coin.id}
          name={coin.name}
          size="md"
          className="ml-auto"
        />
      </div>

      <div className="flex flex-col gap-1">
        <p className="sr-only">Price</p>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Price
            value={market.price}
            className="text-3xl font-semibold tracking-tight tabular sm:text-4xl"
          />

          <PercentChange
            value={market.changes.h24}
            period="24h"
            className="text-base font-medium"
          />
        </div>

        {(formattedChange !== null || coin.updatedAt !== null) && (
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
            {formattedChange !== null && (
              <span className={cn('tabular', changeTone)}>
                {`${flatChange ? '' : change! > 0 ? '+' : '−'}${formattedChange} (24h)`}
              </span>
            )}

            {formattedChange !== null && coin.updatedAt !== null && (
              <span aria-hidden="true">·</span>
            )}

            {coin.updatedAt !== null && (
              <span>
                {'Updated '}

                <RelativeTime value={coin.updatedAt} />
              </span>
            )}
          </p>
        )}
      </div>

      <RangeBar
        low={market.low24h}
        high={market.high24h}
        current={market.price}
        period="24h"
        label="24h price range"
      />
    </div>
  );
}
