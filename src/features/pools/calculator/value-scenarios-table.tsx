import { formatPercent, formatTokenPrice, formatUsd } from '@/lib/format';
import { cn } from '@/lib/utils';

import { type ValueScenario } from './liquidity-math';

export type ScenarioRow = ValueScenario & { label?: string };

export function ValueScenariosTable({
  rows,
  quoteSymbol,
}: {
  rows: ScenarioRow[];
  quoteSymbol: string;
}) {
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[34rem] text-sm tabular">
        <caption className="sr-only">
          Position value compared with holding the deposited tokens, at
          different prices
        </caption>

        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="pb-2 text-left font-normal">
              Price move
            </th>

            <th scope="col" className="pb-2 text-right font-normal">
              {`Price (${quoteSymbol})`}
            </th>

            <th scope="col" className="pb-2 text-right font-normal">
              Position
            </th>

            <th scope="col" className="pb-2 text-right font-normal">
              Holding
            </th>

            <th scope="col" className="pb-2 text-right font-normal">
              vs holding
            </th>
          </tr>
        </thead>

        <tbody className="divide-y">
          {rows.map((row) => (
            <tr
              key={`${row.label ?? ''}:${row.priceChange}`}
              className={cn(row.priceChange === 0 && 'bg-secondary/50')}
            >
              <th scope="row" className="py-2 text-left font-medium">
                {formatPercent(row.priceChange, { signed: true })}

                {row.label ? (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {row.label}
                  </span>
                ) : (
                  !row.inRange &&
                  row.priceChange !== 0 && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      Out of range
                    </span>
                  )
                )}
              </th>

              <td className="py-2 text-right">{formatTokenPrice(row.price)}</td>

              <td className="py-2 text-right">
                {formatUsd(row.positionValueUsd)}
              </td>

              <td className="py-2 text-right text-muted-foreground">
                {formatUsd(row.holdValueUsd)}
              </td>

              <td
                className={cn(
                  'py-2 text-right font-medium',
                  row.versusHold < -0.005 && 'text-down',
                )}
              >
                {formatPercent(row.versusHold, { signed: true })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
