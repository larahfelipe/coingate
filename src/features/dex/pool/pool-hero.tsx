import { type ReactNode } from 'react';

import { CopyButton } from '@/components/data/copy-button';
import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { TokenPairIcon } from '@/components/data/token-pair';
import { Badge } from '@/components/ui';
import {
  formatFeeTier,
  formatTokenPrice,
  isFiniteNumber,
  shortenAddress,
} from '@/lib/format';
import { type Pool } from '@/types';

export function PoolHero({
  pool,
  actions,
}: {
  pool: Pool;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 animate-fade-up">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <TokenPairIcon
            base={pool.baseToken}
            quote={pool.quoteToken}
            size={32}
          />

          <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">
            {pool.baseToken.symbol}

            <span className="text-muted-foreground">{` / ${pool.quoteToken.symbol}`}</span>
          </h1>

          {pool.dex.name && <Badge variant="secondary">{pool.dex.name}</Badge>}

          <Badge variant="outline">{pool.network.name}</Badge>

          {pool.feePercentage !== null && (
            <Badge variant="outline">
              <span className="sr-only">Fee tier </span>

              {formatFeeTier(pool.feePercentage)}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Price
            value={pool.priceUsd}
            className="text-3xl font-semibold tracking-tight tabular"
          />

          <PercentChange
            value={pool.priceChange.h24}
            period="24h"
            className="text-base font-medium"
          />
        </div>

        {isFiniteNumber(pool.priceInQuote) && (
          <p className="text-sm break-words text-muted-foreground tabular">
            {`1 ${pool.baseToken.symbol} = ${formatTokenPrice(pool.priceInQuote)} ${pool.quoteToken.symbol}`}
          </p>
        )}
      </div>

      <div className="flex flex-col items-start gap-3 sm:items-end">
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}

        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>Pool</span>

          <code
            title={pool.address}
            className="rounded bg-secondary px-1.5 py-0.5 font-mono text-foreground"
          >
            {shortenAddress(pool.address, 6)}
          </code>

          <CopyButton value={pool.address} label="Copy pool address" />
        </div>
      </div>
    </div>
  );
}
