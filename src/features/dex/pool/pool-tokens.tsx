import Link from 'next/link';

import { CopyButton } from '@/components/data/copy-button';
import { Section } from '@/components/data/section';
import { TokenIcon } from '@/components/data/token-icon';
import { shortenAddress } from '@/lib/format';
import { coinHref } from '@/lib/routes';
import { SOURCES } from '@/lib/site';
import { type Pool, type PoolToken } from '@/types';

function TokenRow({ token, role }: { token: PoolToken; role: string }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <TokenIcon src={token.image} name={token.name} size={28} />

        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">
            {token.coingeckoId ? (
              <Link
                href={coinHref(token.coingeckoId)}
                prefetch={false}
                className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                {token.name}
              </Link>
            ) : (
              token.name
            )}
          </span>

          <span className="truncate text-xs text-muted-foreground">{`${token.symbol} · ${role}`}</span>
        </div>
      </div>

      {token.address && (
        <span className="flex shrink-0 items-center gap-1">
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

      <p className="pb-4 text-xs text-muted-foreground">
        Always verify contract addresses before trading.
      </p>
    </Section>
  );
}
