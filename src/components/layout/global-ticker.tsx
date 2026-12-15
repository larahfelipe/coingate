import Link from 'next/link';
import { connection } from 'next/server';

import { PercentChange } from '@/components/data/percent-change';
import { formatCompactUsd, formatInteger, formatPercent } from '@/lib/format';
import { getGlobalMarket } from '@/server/coingecko/api';

function TickerItem({
  label,
  href,
  children,
}: {
  label: string;
  href?: string;
  children: React.ReactNode;
}) {
  const content = (
    <>
      <span className="text-muted-foreground">{label}</span>

      <span className="inline-flex items-center gap-1 font-medium text-foreground tabular">
        {children}
      </span>
    </>
  );

  return (
    <li className="flex shrink-0 items-center gap-1.5">
      {href ? (
        <Link
          href={href}
          className="-my-1 inline-flex items-center gap-1.5 rounded-sm py-1 outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/50 [&:hover_span]:text-primary"
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </li>
  );
}

export async function GlobalTicker() {
  await connection();
  const market = await getGlobalMarket();

  return (
    <ul
      aria-label="Global market overview"
      className="flex animate-in items-center gap-6 fade-in duration-500"
    >
      <TickerItem label="Coins" href="/coins">
        {formatInteger(market.activeCryptocurrencies)}
      </TickerItem>

      <TickerItem label="Exchanges" href="/exchanges">
        {formatInteger(market.markets)}
      </TickerItem>

      <TickerItem label="Market cap">
        <span>{formatCompactUsd(market.totalMarketCapUsd)}</span>

        <PercentChange value={market.marketCapChange24h} period="24h" />
      </TickerItem>

      <TickerItem label="24h volume">
        {formatCompactUsd(market.totalVolumeUsd)}
      </TickerItem>

      <TickerItem label="Dominance">
        {market.dominance
          .slice(0, 2)
          .map(({ symbol, share }) => `${symbol} ${formatPercent(share)}`)
          .join(' · ')}
      </TickerItem>
    </ul>
  );
}
