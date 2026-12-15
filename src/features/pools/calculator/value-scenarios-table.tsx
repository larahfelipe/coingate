import { formatPercent, formatTokenPrice, formatUsd } from '@/lib/format';
import { cn } from '@/lib/utils';

import { type ScenarioRow } from './calculator-utils';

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
            <th scope="col" className="pr-3 pb-2 text-left font-normal">
              Price move
            </th>

            <th scope="col" className="px-3 pb-2 text-right font-normal">
              {`Price (${quoteSymbol})`}
            </th>

            <th scope="col" className="px-3 pb-2 text-right font-normal">
              Position
            </th>

            <th scope="col" className="px-3 pb-2 text-right font-normal">
              Holding
            </th>

            <th scope="col" className="pb-2 pl-3 text-right font-normal">
              vs holding
            </th>
          </tr>
        </thead>

        <tbody className="divide-y">
          {rows.map((row) => {
            const isCurrent = row.priceChange === 0;
            const note = row.label
              ? row.label
              : isCurrent
                ? row.inRange
                  ? 'Current'
                  : 'Current · Out of range'
                : !row.inRange
                  ? 'Out of range'
                  : null;

            return (
              <tr
                key={`${row.label ?? ''}:${row.priceChange}`}
                className={cn(isCurrent && 'bg-secondary/50')}
              >
                <th scope="row" className="py-2 pr-3 text-left font-medium">
                  {formatPercent(row.priceChange, { signed: true })}

                  {note && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      {note}
                    </span>
                  )}
                </th>

                <td className="px-3 py-2 text-right">
                  {formatTokenPrice(row.price)}
                </td>

                <td className="px-3 py-2 text-right">
                  {formatUsd(row.positionValueUsd)}
                </td>

                <td className="px-3 py-2 text-right text-muted-foreground">
                  {formatUsd(row.holdValueUsd)}
                </td>

                <td
                  className={cn(
                    'py-2 pl-3 text-right font-medium',
                    row.versusHold < -0.005 && 'text-down',
                  )}
                >
                  {formatPercent(row.versusHold, { signed: true })}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
