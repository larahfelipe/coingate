import { type ReactNode } from 'react';

import { connection } from 'next/server';

import { CompactUsd } from '@/components/data/compact-usd';
import { RelativeTime } from '@/components/data/relative-time';
import { Section } from '@/components/data/section';
import { Stat, StatList } from '@/components/data/stat';
import { EMPTY_VALUE, formatFeeTier, formatPercent } from '@/lib/format';
import { SOURCES } from '@/lib/site';
import {
  AVERAGE_VOLUME_DAYS,
  getPoolAverageDailyVolume,
} from '@/server/geckoterminal/api';
import { type Pool } from '@/types';

import {
  estimatedDailyFees,
  estimatedFeeApr,
  feeRateOf,
} from '../pool-metrics';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>

      <StatList className="sm:grid-cols-2 lg:grid-cols-4">{children}</StatList>
    </div>
  );
}

export async function PoolYieldSection({ pool }: { pool: Pool }) {
  await connection();
  const averageVolume = await getPoolAverageDailyVolume(
    pool.network.id,
    pool.address,
    pool.createdAt,
  ).catch(() => null);

  const feeRate = feeRateOf(pool);
  const fees24h = estimatedDailyFees(pool.volumeUsd.h24, feeRate);
  const feesAverage = estimatedDailyFees(averageVolume, feeRate);

  return (
    <Section
      title="Fees and yield"
      description="Figures reported by GeckoTerminal, and pool-wide estimates calculated from them."
      source={{
        name: 'GeckoTerminal',
        href: SOURCES.GeckoTerminal.pool(pool.network.id, pool.address),
      }}
      updatedAt={pool.fetchedAt}
    >
      <div className="flex flex-col gap-6">
        <Group title="Reported">
          <Stat
            label="Fee tier"
            hint="Swap fee charged to traders, as reported by GeckoTerminal."
            value={formatFeeTier(pool.feePercentage)}
          />

          <Stat
            label="TVL"
            hint="Total value of the tokens held in the pool, in USD."
            value={<CompactUsd value={pool.liquidityUsd} />}
          />

          <Stat
            label="24h volume"
            value={<CompactUsd value={pool.volumeUsd.h24} />}
          />

          <Stat
            label="Pool age"
            value={
              pool.createdAt ? (
                <RelativeTime value={pool.createdAt} variant="age" />
              ) : (
                EMPTY_VALUE
              )
            }
          />
        </Group>

        <Group title="Calculated from reported data">
          <Stat
            estimate
            label="24h fees"
            hint="24h volume × fee tier. Some DEXes keep part of the fee for the protocol, so LPs can receive less."
            value={<CompactUsd value={fees24h} />}
          />

          <Stat
            estimate
            label="Fee APR (24h)"
            hint="24h fees × 365 ÷ TVL, as if every dollar of liquidity earned the same share. Excludes token incentives."
            value={formatPercent(estimatedFeeApr(fees24h, pool.liquidityUsd))}
          />

          <Stat
            label={`${AVERAGE_VOLUME_DAYS}d avg daily volume`}
            hint={`Total volume over the last ${AVERAGE_VOLUME_DAYS} full UTC days ÷ ${AVERAGE_VOLUME_DAYS}, from GeckoTerminal daily candles. Shown only for pools at least ${AVERAGE_VOLUME_DAYS} days old.`}
            value={<CompactUsd value={averageVolume} />}
          />

          <Stat
            estimate
            label={`Fee APR (${AVERAGE_VOLUME_DAYS}d avg)`}
            hint={`${AVERAGE_VOLUME_DAYS}-day average daily volume × fee tier × 365 ÷ current TVL.`}
            value={formatPercent(
              estimatedFeeApr(feesAverage, pool.liquidityUsd),
            )}
          />
        </Group>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Pool-wide APRs average fees over all liquidity. Concentrated liquidity
          positions earn more or less depending on their range and on how much
          other liquidity is active at the current price. APY is not shown
          because fees are not reinvested automatically.
        </p>
      </div>
    </Section>
  );
}
