import { connection } from 'next/server';

import { TriangleAlert } from 'lucide-react';

import { AreaChart } from '@/components/charts/area-chart';
import { ExternalLink } from '@/components/data/external-link';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import { Badge } from '@/components/ui';
import { TickersTable } from '@/features/coin/tickers-table';
import {
  formatBtc,
  formatCompactUsd,
  formatInteger,
  isFiniteNumber,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { getBtcUsdRate, getExchangeVolumeChart } from '@/server/coingecko/api';
import { type ExchangeDetail } from '@/types';

const VOLUME_DAYS = 90;

export function ExchangeHero({ exchange }: { exchange: ExchangeDetail }) {
  return (
    <div className="flex flex-wrap items-center gap-4 animate-fade-up">
      <TokenIcon
        src={exchange.image}
        name={exchange.name}
        size={44}
        className="rounded-xl"
      />

      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {exchange.name}
          </h1>

          {exchange.centralized !== null && (
            <Badge variant="secondary">
              {exchange.centralized ? 'Centralized' : 'Decentralized'}
            </Badge>
          )}

          {exchange.hasTradingIncentive && (
            <Badge variant="warning">Trading incentives</Badge>
          )}
        </div>

        <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
          {[
            exchange.trustScoreRank !== null &&
              `Trust rank #${exchange.trustScoreRank}`,
            exchange.country,
            exchange.yearEstablished !== null &&
              `Est. ${exchange.yearEstablished}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      {exchange.links.length > 0 && (
        <ul
          className="flex flex-wrap gap-1.5 sm:ml-auto"
          aria-label={`${exchange.name} links`}
        >
          {exchange.links.map((link) => (
            <li key={link.href}>
              <ExternalLink
                href={link.href}
                className="rounded-md bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground hover:bg-accent hover:no-underline"
              >
                {link.label}
              </ExternalLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ExchangeNotice({ exchange }: { exchange: ExchangeDetail }) {
  if (!exchange.notice) return null;

  return (
    <div
      role="note"
      className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
    >
      <TriangleAlert
        className="mt-0.5 size-4 shrink-0 text-warning"
        aria-hidden="true"
      />

      <p className="whitespace-pre-line">
        <span className="font-medium">Notice from CoinGecko: </span>

        {exchange.notice}
      </p>
    </div>
  );
}

export async function ExchangeStats({
  exchange,
}: {
  exchange: ExchangeDetail;
}) {
  await connection();
  const btcUsd = await getBtcUsdRate().catch(() => null);
  const usd = (value: number | null) =>
    isFiniteNumber(value) && isFiniteNumber(btcUsd)
      ? `≈ ${formatCompactUsd(value * btcUsd)}`
      : undefined;

  return (
    <section
      aria-label="Exchange statistics"
      className="rounded-xl border bg-card p-5"
    >
      <StatList>
        <Stat
          label="Trust score"
          hint="CoinGecko trust score from 0 to 10."
          value={
            isFiniteNumber(exchange.trustScore)
              ? `${exchange.trustScore}/10`
              : '—'
          }
        />

        <Stat
          label="24h volume (normalized)"
          hint="Volume adjusted by CoinGecko to discount suspected wash trading. USD estimate uses the current BTC price."
          value={formatBtc(exchange.volume24hBtcNormalized)}
          sub={
            <span className="text-muted-foreground">
              {usd(exchange.volume24hBtcNormalized)}
            </span>
          }
        />

        <Stat
          label="24h volume (reported)"
          value={formatBtc(exchange.volume24hBtc)}
          sub={
            <span className="text-muted-foreground">
              {usd(exchange.volume24hBtc)}
            </span>
          }
        />

        <Stat
          label="Listed coins / pairs"
          value={`${formatInteger(exchange.coins)} / ${formatInteger(exchange.pairs)}`}
        />
      </StatList>
    </section>
  );
}

export async function ExchangeVolumeSection({
  exchange,
}: {
  exchange: ExchangeDetail;
}) {
  await connection();
  const volume = await getExchangeVolumeChart(exchange.id, VOLUME_DAYS);

  return (
    <Section
      title="Trading volume"
      description={`24h trading volume in BTC over the last ${VOLUME_DAYS} days`}
      source={{
        name: 'CoinGecko',
        href: SOURCES.CoinGecko.exchange(exchange.id),
      }}
    >
      {volume.length > 1 ? (
        <AreaChart
          data={volume}
          format="btc"
          tone="primary"
          label={`${exchange.name} trading volume in BTC, last ${VOLUME_DAYS} days`}
          height={260}
        />
      ) : (
        <EmptyState title="No volume history reported" />
      )}
    </Section>
  );
}

export function ExchangeMarkets({ exchange }: { exchange: ExchangeDetail }) {
  return (
    <Section
      title={`${exchange.name} markets`}
      description="Top trading pairs reported by the exchange. Stale and anomalous tickers are excluded."
      source={{
        name: 'CoinGecko',
        href: SOURCES.CoinGecko.exchange(exchange.id),
      }}
      contentClassName="p-0 pt-3"
    >
      <TickersTable
        tickers={exchange.tickers}
        label={`${exchange.name} trading pairs`}
        context="exchange"
      />
    </Section>
  );
}
