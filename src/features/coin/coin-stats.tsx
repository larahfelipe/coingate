import { PercentChange } from '@/components/data/percent-change';
import { Progress } from '@/components/data/progress';
import { StatRow } from '@/components/data/stat';
import {
  formatCompact,
  formatCompactUsd,
  formatInteger,
  formatPercent,
  formatRatio,
  formatUsd,
  isFiniteNumber,
} from '@/lib/format';
import { type CoinDetail } from '@/types';

const supply = (value: number | null, symbol: string) =>
  isFiniteNumber(value) ? `${formatCompact(value)} ${symbol}` : '—';

const withTitle = (
  value: number | null,
  format: (value: number | null) => string,
) => <span title={formatUsd(value)}>{format(value)}</span>;

export function CoinStats({ coin }: { coin: CoinDetail }) {
  const { market, symbol } = coin;
  const volumeToMcap =
    isFiniteNumber(market.volume24h) &&
    isFiniteNumber(market.marketCap) &&
    market.marketCap > 0
      ? market.volume24h / market.marketCap
      : null;
  const circulatingShare =
    isFiniteNumber(market.circulatingSupply) &&
    isFiniteNumber(market.maxSupply) &&
    market.maxSupply > 0
      ? (market.circulatingSupply / market.maxSupply) * 100
      : null;

  return (
    <section
      aria-labelledby="coin-stats"
      className="rounded-xl border bg-card px-5 py-3"
    >
      <h2 id="coin-stats" className="sr-only">
        Market statistics
      </h2>

      <dl className="divide-y">
        <StatRow
          label="Market cap"
          hint="Price × circulating supply, as reported by CoinGecko."
          value={
            <span className="flex flex-col items-end">
              {withTitle(market.marketCap, formatCompactUsd)}

              <PercentChange
                value={market.marketCapChange24h}
                period="24h"
                className="text-xs font-normal"
              />
            </span>
          }
        />

        <StatRow
          label="Fully diluted valuation"
          hint="Reported by CoinGecko: the coin’s value at the current price, counting supply that is not yet in circulation."
          value={withTitle(market.fdv, formatCompactUsd)}
        />

        <StatRow
          label="24h trading volume"
          value={withTitle(market.volume24h, formatCompactUsd)}
        />

        <StatRow
          label="Volume / market cap"
          hint="Calculated: 24h volume ÷ market cap. Higher values mean more trading relative to size."
          value={formatRatio(volumeToMcap)}
        />

        <div className="flex flex-col gap-2 py-2.5">
          <StatRow
            label="Circulating supply"
            hint="Coins currently circulating in the market and available to the public."
            value={supply(market.circulatingSupply, symbol)}
          />

          {circulatingShare !== null && (
            <Progress
              value={circulatingShare}
              tone="muted"
              label={`${formatPercent(circulatingShare)} of max supply in circulation`}
              className="h-1"
            />
          )}
        </div>

        <StatRow
          label="Total supply"
          value={supply(market.totalSupply, symbol)}
        />

        <StatRow
          label="Max supply"
          hint="The maximum number of coins that will ever exist, as reported by CoinGecko."
          value={
            market.maxSupplyInfinite ? '∞' : supply(market.maxSupply, symbol)
          }
        />

        {isFiniteNumber(market.tvl) && (
          <StatRow
            label="Total value locked"
            value={withTitle(market.tvl, formatCompactUsd)}
          />
        )}

        {isFiniteNumber(market.mcapToTvl) && (
          <StatRow
            label="Market cap / TVL"
            hint="Reported by CoinGecko. Below 1 means the protocol holds more value than its market cap."
            value={formatRatio(market.mcapToTvl)}
          />
        )}

        {isFiniteNumber(coin.watchlistUsers) && (
          <StatRow
            label="CoinGecko watchlists"
            value={formatInteger(coin.watchlistUsers)}
          />
        )}
      </dl>
    </section>
  );
}
