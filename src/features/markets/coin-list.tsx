import Link from 'next/link';

import { PercentChange } from '@/components/data/percent-change';
import { Price } from '@/components/data/price';
import { TokenIcon } from '@/components/data/token-icon';
import { coinHref } from '@/lib/routes';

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
        className="grid grid-cols-[minmax(0,1fr)_auto_4.75rem] items-center gap-2 text-[11px] text-muted-foreground"
      >
        <span>Coin</span>

        <span className="text-right">Price</span>

        <span className="text-right">24h</span>
      </div>

      <ol aria-label={label} className="-mx-2 flex flex-col">
        {coins.map((coin) => (
          <li key={coin.id}>
            <Link
              href={coinHref(coin.id)}
              className="grid grid-cols-[minmax(0,1fr)_auto_4.75rem] items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <span className="flex min-w-0 items-center gap-2">
                <TokenIcon src={coin.image} name={coin.name} size={20} />

                <span
                  title={`${coin.name} (${coin.symbol})`}
                  className="min-w-0 truncate"
                >
                  <span className="font-medium">{coin.name}</span>

                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {coin.symbol}
                  </span>
                </span>
              </span>

              <Price
                value={coin.price}
                className="text-right text-xs tabular"
              />

              <PercentChange
                value={coin.change24h}
                className="text-right text-xs"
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
