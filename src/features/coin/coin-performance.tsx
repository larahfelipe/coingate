import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { Section } from '@/components/data/section';
import { formatDate, formatPercent } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type CoinDetail, type PriceChanges } from '@/types';

const PERIODS: { key: keyof PriceChanges; label: string }[] = [
  { key: 'h1', label: '1h' },
  { key: 'h24', label: '24h' },
  { key: 'd7', label: '7d' },
  { key: 'd14', label: '14d' },
  { key: 'd30', label: '30d' },
  { key: 'd60', label: '60d' },
  { key: 'd200', label: '200d' },
  { key: 'y1', label: '1y' },
];

export function CoinPerformance({ coin }: { coin: CoinDetail }) {
  return (
    <Section
      title="Price performance"
      description="Change in USD price over each period"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
    >
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4 2xl:grid-cols-8">
        {PERIODS.map(({ key, label }) => (
          <div
            key={key}
            className="flex min-w-0 flex-col items-center gap-1 bg-card px-2 py-3"
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>

            <dd className="max-w-full truncate text-sm font-medium">
              <PercentChange value={coin.market.changes[key]} />
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

export function CoinExtremes({ coin }: { coin: CoinDetail }) {
  const { market } = coin;
  if (market.ath === null && market.atl === null) return null;

  const items = [
    {
      label: 'All-time high',
      price: market.ath,
      change: market.athChange,
      date: market.athDate,
    },
    {
      label: 'All-time low',
      price: market.atl,
      change: market.atlChange,
      date: market.atlDate,
    },
  ];

  return (
    <Section
      title="All-time high & low"
      description="Current price relative to historical extremes"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
    >
      <dl className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex flex-col gap-1 rounded-lg border px-4 py-3"
          >
            <dt className="text-xs text-muted-foreground">{item.label}</dt>

            <dd className="flex flex-wrap items-baseline gap-x-2 text-lg font-semibold tabular">
              <Price value={item.price} />

              <PercentChange
                value={item.change}
                className="text-xs font-medium"
              />
            </dd>

            <dd className="text-xs text-muted-foreground">
              {formatDate(item.date)}

              {item.change !== null && (
                <span className="sr-only">{`, current price is ${formatPercent(item.change, { signed: true })} from this level`}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
