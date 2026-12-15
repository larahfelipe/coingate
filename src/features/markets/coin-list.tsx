import Link from 'next/link';

import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { TokenIcon } from '@/components/data/token-icon';

type CoinListItem = {
  id: string;
  name: string;
  symbol: string;
  image: string | null;
  price: number | null;
  change24h: number | null;
};

export function CoinList({
  coins,
  label,
}: {
  coins: CoinListItem[];
  label: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        aria-hidden="true"
        className="flex items-center justify-end gap-2.5 text-[11px] text-muted-foreground"
      >
        <span className="mr-auto">Coin</span>

        <span>Price</span>

        <span className="min-w-16 text-right">24h</span>
      </div>

      <ol aria-label={label} className="-mx-2 flex flex-col">
        {coins.map((coin) => (
          <li key={coin.id}>
            <Link
              href={`/coins/${coin.id}`}
              className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <TokenIcon src={coin.image} name={coin.name} size={20} />

              <span className="min-w-0 flex-1 truncate">
                <span className="font-medium">{coin.name}</span>

                <span className="ml-1.5 text-xs text-muted-foreground">
                  {coin.symbol}
                </span>
              </span>

              <Price value={coin.price} className="shrink-0 text-xs tabular" />

              <PercentChange
                value={coin.change24h}
                className="min-w-16 shrink-0 text-right text-xs"
              />

              {coin.change24h !== null && (
                <span className="sr-only"> in 24h</span>
              )}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
