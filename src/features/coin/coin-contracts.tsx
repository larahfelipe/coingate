import { connection } from 'next/server';

import { ChevronDown } from 'lucide-react';

import { CopyButton } from '@/components/data/copy-button';
import { Section } from '@/components/data/section';
import { shortenAddress } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { getNetworks } from '@/server/geckoterminal/api';
import { type CoinDetail } from '@/types';

const INITIAL_CONTRACTS = 5;

const humanize = (id: string) =>
  id
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

function ContractRow({
  networkName,
  address,
}: {
  networkName: string;
  address: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="truncate text-muted-foreground">{networkName}</span>

      <span className="flex shrink-0 items-center gap-1">
        <code
          title={address}
          className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs"
        >
          {shortenAddress(address, 5)}
        </code>

        <CopyButton
          value={address}
          label={`Copy ${networkName} contract address`}
        />
      </span>
    </li>
  );
}

export async function CoinContracts({ coin }: { coin: CoinDetail }) {
  if (!coin.platforms.length) return null;

  await connection();
  const networks = await getNetworks().catch(() => []);
  const names = new Map(
    networks.flatMap((network) =>
      network.coingeckoPlatformId
        ? [[network.coingeckoPlatformId, network.name]]
        : [],
    ),
  );

  const items = coin.platforms.map((platform) => ({
    key: `${platform.platformId}:${platform.address}`,
    networkName:
      names.get(platform.platformId) ?? humanize(platform.platformId),
    address: platform.address,
  }));

  const primary = items.slice(0, INITIAL_CONTRACTS);
  const overflow = items.slice(INITIAL_CONTRACTS);

  return (
    <Section
      title="Contracts"
      source={{ name: 'CoinGecko', href: SOURCES.CoinGecko.coin(coin.id) }}
      contentClassName="pt-3"
    >
      <ul className="flex flex-col gap-2.5 text-sm">
        {primary.map((item) => (
          <ContractRow
            key={item.key}
            networkName={item.networkName}
            address={item.address}
          />
        ))}
      </ul>

      {overflow.length > 0 && (
        <details className="group mt-3 border-t pt-2.5">
          <summary className="inline-flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">
              {`Show all ${items.length} contracts (+${overflow.length})`}
            </span>

            <span className="hidden group-open:inline">
              Show fewer contracts
            </span>

            <ChevronDown
              className="size-3.5 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <ul className="mt-2.5 flex flex-col gap-2.5 text-sm">
            {overflow.map((item) => (
              <ContractRow
                key={item.key}
                networkName={item.networkName}
                address={item.address}
              />
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}
