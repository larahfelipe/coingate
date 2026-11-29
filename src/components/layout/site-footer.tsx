import { ExternalLink } from '@/components/data/external-link';
import { SITE, SOURCES } from '@/lib/site';

import { Logo } from './logo';

const SOURCE_DETAILS = [
  {
    source: SOURCES.CoinGecko,
    scope: 'Prices, market caps, exchanges and categories',
  },
  {
    source: SOURCES.GeckoTerminal,
    scope: 'DEX pools, on-chain trades and OHLCV',
  },
  {
    source: SOURCES.DefiLlama,
    scope: 'Total value locked by chain and protocol',
  },
  {
    source: { name: 'EVM JSON-RPC', href: 'https://www.publicnode.com' },
    scope:
      'Uniswap V3 pool state for the range calculator, via PublicNode by default',
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t">
      <div className="container-page grid gap-10 py-10 md:grid-cols-[1fr_2fr]">
        <div className="flex flex-col gap-3">
          <Logo />

          <p className="max-w-xs text-sm text-muted-foreground">
            {SITE.description}
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          {SOURCE_DETAILS.map(({ source, scope }) => (
            <div key={source.name} className="flex flex-col gap-1.5 text-sm">
              <ExternalLink href={source.href} className="w-fit font-medium">
                {source.name}
              </ExternalLink>

              <p className="text-muted-foreground">{scope}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t">
        <p className="container-page py-5 text-xs leading-relaxed text-muted-foreground">
          Figures come from third-party APIs and on-chain reads. They are cached
          and refreshed every 1 to 60 minutes depending on how fast they change,
          and may differ from other venues. Estimates are marked “est.” Nothing
          on this site is financial advice.
        </p>
      </div>
    </footer>
  );
}
