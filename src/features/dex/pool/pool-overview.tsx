import { type ReactNode } from 'react';

import Link from 'next/link';

import { CopyButton } from '@/components/data/copy-button';
import { ExternalLink } from '@/components/data/external-link';
import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { RelativeTime } from '@/components/data/relative-time';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { TokenIcon } from '@/components/data/token-icon';
import { TokenPairIcon } from '@/components/data/token-pair';
import { Badge } from '@/components/ui';
import {
  formatCompactUsd,
  formatFeeTier,
  formatInteger,
  formatPercent,
  formatTokenAmount,
  formatUsd,
  shortenAddress,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type Pool, type PoolToken, type TimeframeValues } from '@/types';

const TIMEFRAMES: { key: keyof TimeframeValues; label: string }[] = [
  { key: 'm5', label: '5m' },
  { key: 'h1', label: '1h' },
  { key: 'h6', label: '6h' },
  { key: 'h24', label: '24h' },
];

export function PoolHero({
  pool,
  actions,
}: {
  pool: Pool;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 animate-fade-up">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <TokenPairIcon
            base={pool.baseToken}
            quote={pool.quoteToken}
            size={32}
          />

          <h1 className="text-2xl font-semibold tracking-tight">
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
            className="text-base font-medium"
          />
        </div>

        <p className="text-sm text-muted-foreground tabular">
          {`1 ${pool.baseToken.symbol} = ${formatTokenAmount(pool.priceInQuote)} ${pool.quoteToken.symbol}`}
        </p>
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

export function PoolStats({ pool }: { pool: Pool }) {
  const { h24 } = pool.transactions;

  return (
    <section
      aria-label="Pool statistics"
      className="rounded-xl border bg-card p-5"
    >
      <StatList className="lg:grid-cols-6">
        <Stat
          label="Liquidity"
          hint="Total value of tokens held in the pool, in USD."
          value={
            <span title={formatUsd(pool.liquidityUsd)}>
              {formatCompactUsd(pool.liquidityUsd)}
            </span>
          }
        />

        <Stat
          label="24h volume"
          value={
            <span title={formatUsd(pool.volumeUsd.h24)}>
              {formatCompactUsd(pool.volumeUsd.h24)}
            </span>
          }
        />

        <Stat
          label="FDV"
          hint="Fully diluted valuation of the base token."
          value={formatCompactUsd(pool.fdvUsd)}
        />

        <Stat
          label="Market cap"
          hint="Shown only when the token’s circulating supply is verified on CoinGecko."
          value={formatCompactUsd(pool.marketCapUsd)}
        />

        <Stat
          label="24h transactions"
          value={formatInteger(h24.buys + h24.sells)}
        />

        <Stat
          label="Pool created"
          value={pool.createdAt ? <RelativeTime value={pool.createdAt} /> : '—'}
        />
      </StatList>
    </section>
  );
}

export function PoolActivity({ pool }: { pool: Pool }) {
  const { h24 } = pool.transactions;
  const total = h24.buys + h24.sells;
  const buyShare = total > 0 ? (h24.buys / total) * 100 : null;

  return (
    <Section
      title="Activity"
      description="Price change and volume by timeframe"
      source={{
        name: 'GeckoTerminal',
        href: SOURCES.GeckoTerminal.pool(pool.network.id, pool.address),
      }}
    >
      <div className="flex flex-col gap-5">
        <table className="w-full text-sm tabular">
          <caption className="sr-only">
            Price change and volume by timeframe
          </caption>

          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="pb-2 text-left font-normal">
                <span className="sr-only">Timeframe</span>
              </th>

              <th scope="col" className="pb-2 text-right font-normal">
                Change
              </th>

              <th scope="col" className="pb-2 text-right font-normal">
                Volume
              </th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {TIMEFRAMES.map(({ key, label }) => (
              <tr key={key}>
                <th scope="row" className="py-2 text-left font-medium">
                  {label}
                </th>

                <td className="py-2 text-right">
                  <PercentChange value={pool.priceChange[key]} />
                </td>

                <td className="py-2 text-right">
                  {formatCompactUsd(pool.volumeUsd[key])}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {buyShare !== null && (
          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs">
              <span>
                <span className="font-medium text-up">{`${formatInteger(h24.buys)} buys`}</span>

                {h24.buyers !== null && (
                  <span className="text-muted-foreground">{` · ${formatInteger(h24.buyers)} buyers`}</span>
                )}
              </span>

              <span>
                {h24.sellers !== null && (
                  <span className="text-muted-foreground">{`${formatInteger(h24.sellers)} sellers · `}</span>
                )}

                <span className="font-medium text-down">{`${formatInteger(h24.sells)} sells`}</span>
              </span>
            </div>

            <div
              role="img"
              aria-label={`Last 24 hours: ${formatPercent(buyShare)} of transactions were buys`}
              className="flex h-1.5 gap-0.5"
            >
              <div
                className="rounded-l-full bg-up"
                style={{ flexGrow: buyShare }}
              />

              <div
                className="rounded-r-full bg-down"
                style={{ flexGrow: 100 - buyShare }}
              />
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}

function TokenRow({ token, role }: { token: PoolToken; role: string }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <TokenIcon src={token.image} name={token.name} size={28} />

      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-medium">
          {token.coingeckoId ? (
            <Link
              href={`/coins/${token.coingeckoId}`}
              className="hover:underline"
            >
              {token.name}
            </Link>
          ) : (
            token.name
          )}
        </span>

        <span className="text-xs text-muted-foreground">{`${token.symbol} · ${role}`}</span>
      </div>

      {token.address && (
        <span className="flex items-center gap-1">
          <code
            title={token.address}
            className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs"
          >
            {shortenAddress(token.address)}
          </code>

          <CopyButton
            value={token.address}
            label={`Copy ${token.symbol} address`}
          />
        </span>
      )}
    </li>
  );
}

export function PoolTokens({ pool }: { pool: Pool }) {
  return (
    <Section
      title="Tokens"
      source={{
        name: 'GeckoTerminal',
        href: SOURCES.GeckoTerminal.pool(pool.network.id, pool.address),
      }}
      contentClassName="py-0"
    >
      <ul className="divide-y">
        <TokenRow token={pool.baseToken} role="Base token" />

        <TokenRow token={pool.quoteToken} role="Quote token" />
      </ul>

      <p className="flex flex-wrap gap-x-1.5 pb-4 text-xs text-muted-foreground">
        <span>Always verify contract addresses before trading.</span>

        <ExternalLink
          href={SOURCES.GeckoTerminal.pool(pool.network.id, pool.address)}
        >
          View on GeckoTerminal
        </ExternalLink>
      </p>
    </Section>
  );
}
