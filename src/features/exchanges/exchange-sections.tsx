import { Suspense } from 'react';

import { connection } from 'next/server';

import { AreaChart } from '@/components/charts/area-chart';
import { Callout } from '@/components/data/callout';
import { ExternalLink } from '@/components/data/external-link';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { EmptyState } from '@/components/data/states';
import { TokenIcon } from '@/components/data/token-icon';
import { Badge } from '@/components/ui';
import { TickersTable } from '@/features/coin/tickers-table';
import { formatBtc, formatInteger, isFiniteNumber } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { getBtcUsdRate, getExchangeVolumeChart } from '@/server/coingecko/api';
import { type ExchangeDetail } from '@/types';

import { btcUsdEstimate } from './exchange-columns';

const VOLUME_DAYS = 90;

export function ExchangeHero({ exchange }: { exchange: ExchangeDetail }) {
  const meta = [
    exchange.trustScoreRank !== null &&
      `Trust rank #${exchange.trustScoreRank}`,
    exchange.country,
    isFiniteNumber(exchange.yearEstablished) &&
      exchange.yearEstablished > 0 &&
      `Est. ${exchange.yearEstablished}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-wrap items-center gap-4 animate-fade-up">
      <div className="flex min-w-0 flex-1 items-start gap-4">
        <TokenIcon
          src={exchange.image}
          name={exchange.name}
          size={44}
          className="rounded-xl"
        />

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="min-w-0 text-2xl font-semibold tracking-tight break-words">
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

          {meta && (
            <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
              {meta}
            </p>
          )}
        </div>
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
    <Callout variant="warning">
      <p className="break-words whitespace-pre-line">
        <span className="font-medium">Notice from CoinGecko: </span>

        {exchange.notice}
      </p>
    </Callout>
  );
}

async function VolumeUsdEstimate({ volumeBtc }: { volumeBtc: number | null }) {
  if (!isFiniteNumber(volumeBtc)) return null;
  await connection();
  const btcUsd = await getBtcUsdRate().catch(() => null);
  const estimate = btcUsdEstimate(volumeBtc, btcUsd);
  return estimate ? (
    <span className="text-muted-foreground">{estimate}</span>
  ) : null;
}

export function ExchangeStats({ exchange }: { exchange: ExchangeDetail }) {
  const hasCounts =
    isFiniteNumber(exchange.coins) || isFiniteNumber(exchange.pairs);

  return (
    <section
      aria-label="Exchange statistics"
      className="rounded-xl border bg-card p-5"
    >
      <StatList className="sm:grid-cols-2 lg:grid-cols-4">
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
          label="Trust score rank"
          value={
            isFiniteNumber(exchange.trustScoreRank)
              ? `#${formatInteger(exchange.trustScoreRank)}`
              : '—'
          }
        />

        <Stat
          label="24h volume"
          hint="24h trading volume in BTC, as reported by CoinGecko. The USD figure is an estimate at the current BTC price."
          value={formatBtc(exchange.volume24hBtc)}
          sub={
            <Suspense fallback={null}>
              <VolumeUsdEstimate volumeBtc={exchange.volume24hBtc} />
            </Suspense>
          }
        />

        <Stat
          label="Listed coins / pairs"
          value={
            hasCounts
              ? `${formatInteger(exchange.coins)} / ${formatInteger(exchange.pairs)}`
              : '—'
          }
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
