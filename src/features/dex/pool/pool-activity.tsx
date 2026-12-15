import { PercentChange } from '@/components/data/percent-change';
import { Section } from '@/components/data/section';
import { formatCompactUsd, formatInteger, formatPercent } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type Pool, type TimeframeValues } from '@/types';

const TIMEFRAMES: { key: keyof TimeframeValues; label: string }[] = [
  { key: 'm5', label: '5m' },
  { key: 'h1', label: '1h' },
  { key: 'h6', label: '6h' },
  { key: 'h24', label: '24h' },
];

export function PoolActivity({ pool }: { pool: Pool }) {
  const { h24 } = pool.transactions;
  const buyShare =
    h24.buys !== null && h24.total && h24.total > 0
      ? Math.min(100, Math.max(0, (h24.buys / h24.total) * 100))
      : null;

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
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular">
            <caption className="sr-only">
              Price change and volume by timeframe
            </caption>

            <thead>
              <tr className="text-xs text-muted-foreground">
                <th scope="col" className="pr-3 pb-2 text-left font-normal">
                  <span className="sr-only">Timeframe</span>
                </th>

                <th scope="col" className="px-3 pb-2 text-right font-normal">
                  Change
                </th>

                <th scope="col" className="pb-2 pl-3 text-right font-normal">
                  Volume
                </th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {TIMEFRAMES.map(({ key, label }) => (
                <tr key={key}>
                  <th scope="row" className="py-2 pr-3 text-left font-medium">
                    {label}
                  </th>

                  <td className="px-3 py-2 text-right">
                    <PercentChange value={pool.priceChange[key]} />
                  </td>

                  <td className="py-2 pl-3 text-right">
                    {formatCompactUsd(pool.volumeUsd[key])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {buyShare !== null && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs">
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
              className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted"
            >
              {buyShare > 0 && (
                <div className="bg-up" style={{ flexGrow: buyShare }} />
              )}

              {buyShare < 100 && (
                <div className="bg-down" style={{ flexGrow: 100 - buyShare }} />
              )}
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}
