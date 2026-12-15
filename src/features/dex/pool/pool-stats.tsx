import { CompactUsd } from '@/components/data/compact-usd';
import { RelativeTime } from '@/components/data/relative-time';
import { Stat, StatList } from '@/components/data/stat';
import { formatInteger } from '@/lib/format';
import { type Pool } from '@/types';

export function PoolStats({ pool }: { pool: Pool }) {
  const { h24 } = pool.transactions;

  return (
    <section
      aria-label="Pool statistics"
      className="rounded-xl border bg-card p-5"
    >
      <StatList className="sm:grid-cols-3 xl:grid-cols-6">
        <Stat
          label="Liquidity"
          hint="Total value of tokens held in the pool, in USD."
          value={<CompactUsd value={pool.liquidityUsd} />}
        />

        <Stat
          label="24h volume"
          value={<CompactUsd value={pool.volumeUsd.h24} />}
        />

        <Stat
          label="FDV"
          hint="Fully diluted valuation of the base token."
          value={<CompactUsd value={pool.fdvUsd} />}
        />

        <Stat
          label="Market cap"
          hint="Shown only when the token’s circulating supply is verified on CoinGecko."
          value={<CompactUsd value={pool.marketCapUsd} />}
        />

        <Stat label="24h transactions" value={formatInteger(h24.total)} />

        <Stat
          label="Pool created"
          value={pool.createdAt ? <RelativeTime value={pool.createdAt} /> : '—'}
        />
      </StatList>
    </section>
  );
}
