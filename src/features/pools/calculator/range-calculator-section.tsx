import { connection } from 'next/server';

import { Calculator } from 'lucide-react';

import { Section } from '@/components/data/section';
import { StatRow } from '@/components/data/stat';
import { EmptyState } from '@/components/data/states';
import {
  formatCompact,
  formatFeeTier,
  formatInteger,
  formatPercent,
  formatPrice,
  formatTokenPrice,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import {
  getUniswapV3PoolState,
  UNISWAP_V3_NETWORK_NAMES,
} from '@/server/chain/uniswap-v3';
import {
  getPoolAverageDailyVolume,
  getPoolPriceHistory,
} from '@/server/geckoterminal/api';
import {
  type ConcentratedPoolState,
  type Pool,
  type PoolStateUnsupportedReason,
} from '@/types';

import { currentPrice, lpFeeRate } from './liquidity-math';
import { RangeCalculator } from './range-calculator';

const PRICE_TOLERANCE = 0.1;
const FEE_TOLERANCE = 1e-6;

type UnavailableReason =
  PoolStateUnsupportedReason | 'price' | 'mismatch' | 'liquidity';

const quoteUsdOf = (pool: Pool) => {
  if (pool.quotePriceUsd && pool.quotePriceUsd > 0) return pool.quotePriceUsd;
  return pool.priceUsd && pool.priceInQuote && pool.priceInQuote > 0
    ? pool.priceUsd / pool.priceInQuote
    : null;
};

const unavailableMessage = (reason: UnavailableReason, pool: Pool) => {
  const supported = `Estimates are available for Uniswap V3 pools on ${UNISWAP_V3_NETWORK_NAMES.join(', ')}.`;
  switch (reason) {
    case 'network':
      return `${supported} ${pool.network.name} is not supported yet.`;
    case 'contract':
      return `${supported} This pool was not created by the Uniswap V3 factory on ${pool.network.name}, or its tokens do not match GeckoTerminal’s, so its liquidity cannot be read reliably.`;
    case 'uninitialized':
      return 'The pool contract has no price yet, so there is nothing to estimate from.';
    case 'price':
      return 'GeckoTerminal does not report a USD price for the quote token, so a USD deposit cannot be sized.';
    case 'mismatch':
      return `The on-chain price differs from GeckoTerminal’s by more than ${PRICE_TOLERANCE * 100}%, so the inputs cannot be trusted. Try again in a minute.`;
    case 'liquidity':
      return 'No liquidity is active at the current price, so fee shares cannot be estimated.';
  }
};

function CalculatorUnavailable({
  pool,
  reason,
}: {
  pool: Pool;
  reason: UnavailableReason;
}) {
  return (
    <Section
      title="Range calculator"
      description="Position-level fee estimates need verifiable on-chain liquidity."
    >
      <EmptyState
        icon={Calculator}
        title="No estimate for this pool"
        description={unavailableMessage(reason, pool)}
        className="py-8"
      />
    </Section>
  );
}

const protocolFeeLabel = ({ protocolFeeShare }: ConcentratedPoolState) => {
  const describe = (share: number) =>
    share === 0 ? 'Off' : `${formatPercent(share * 100)} of swap fees`;
  return protocolFeeShare.base === protocolFeeShare.quote
    ? describe(protocolFeeShare.base)
    : null;
};

function OnChainInputs({
  pool,
  state,
  quoteUsd,
}: {
  pool: Pool;
  state: ConcentratedPoolState;
  quoteUsd: number;
}) {
  const onChainFee = state.feeRate * 100;
  const reportedFee = pool.feePercentage;
  const feeDiffers =
    reportedFee !== null && Math.abs(reportedFee - onChainFee) > FEE_TOLERANCE;
  const sameProtocolFee = protocolFeeLabel(state);

  return (
    <Section
      title="On-chain inputs"
      description={`Read from the ${state.protocol} pool contract on ${state.chainName} through a public JSON-RPC endpoint.`}
      source={[
        {
          label: `Contract on ${state.chainName} explorer`,
          href: state.contractUrl,
        },
        {
          name: 'GeckoTerminal',
          href: SOURCES.GeckoTerminal.pool(pool.network.id, pool.address),
        },
      ]}
      updatedAt={state.fetchedAt}
      contentClassName="py-2"
    >
      <dl className="divide-y">
        <StatRow
          label="Price"
          value={`${formatTokenPrice(currentPrice(state))} ${pool.quoteToken.symbol}`}
          hint="Current pool price from slot0, in the quote token."
        />

        <StatRow
          label="Fee tier"
          value={
            feeDiffers
              ? `${formatFeeTier(onChainFee)} (GeckoTerminal: ${formatFeeTier(reportedFee)})`
              : formatFeeTier(onChainFee)
          }
        />

        {sameProtocolFee ? (
          <StatRow label="Protocol fee" value={sameProtocolFee} />
        ) : (
          <>
            <StatRow
              label={`Protocol fee (${pool.baseToken.symbol})`}
              value={formatPercent(state.protocolFeeShare.base * 100)}
            />

            <StatRow
              label={`Protocol fee (${pool.quoteToken.symbol})`}
              value={formatPercent(state.protocolFeeShare.quote * 100)}
            />
          </>
        )}

        <StatRow
          label="LP fee used"
          value={formatFeeTier(lpFeeRate(state) * 100)}
          hint="Fee tier minus the protocol’s share. When the share differs by token, the larger one is used, because the mix of trade directions is unknown."
        />

        <StatRow
          label="Tick spacing"
          value={formatInteger(state.tickSpacing)}
        />

        <StatRow label="Current tick" value={formatInteger(state.tick)} />

        <StatRow
          label="Active liquidity (L)"
          value={formatCompact(state.liquidity)}
          hint="Raw liquidity in range at the current tick. Your share of fees is your liquidity ÷ (this + yours)."
        />

        <StatRow
          label={`${pool.quoteToken.symbol} price`}
          value={formatPrice(quoteUsd)}
          hint="USD price of the quote token reported by GeckoTerminal, used to size the deposit."
        />
      </dl>
    </Section>
  );
}

function AssumptionsAndRisks({ quoteSymbol }: { quoteSymbol: string }) {
  return (
    <Section
      title="Assumptions and risks"
      description="Read these before relying on any estimate. This is not financial advice."
    >
      <div className="grid gap-5 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">
            The estimate assumes
          </h3>

          <ul className="flex list-disc flex-col gap-1.5 pl-4 leading-relaxed text-pretty marker:text-muted-foreground">
            <li>
              Daily volume continues at the chosen rate and all of it trades at
              prices inside your range.
            </li>

            <li>
              Other liquidity stays at today’s level at the current price,
              across your whole range. Real liquidity varies by price and
              changes constantly.
            </li>

            <li>
              Fees are not compounded. Gas, swap costs to open or rebalance, and
              token incentives are excluded.
            </li>

            <li>{`USD values use ${quoteSymbol}’s current price and assume it does not change.`}</li>
          </ul>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted-foreground">Risks</h3>

          <ul className="flex list-disc flex-col gap-1.5 pl-4 leading-relaxed text-pretty marker:text-muted-foreground">
            <li>
              Out of range, a position earns nothing and is held entirely in one
              token.
            </li>

            <li>
              Price moves leave the position worth less than holding
              (impermanent loss). Narrow ranges magnify both fees and this loss.
            </li>

            <li>
              Volume can be short-lived or inflated, and just-in-time liquidity
              can capture fees from large trades.
            </li>

            <li>
              Smart contract, token and network risks apply. Verify contract
              addresses before depositing.
            </li>
          </ul>
        </div>
      </div>
    </Section>
  );
}

export async function RangeCalculatorSection({ pool }: { pool: Pool }) {
  await connection();

  const state = await getUniswapV3PoolState(
    pool.network.id,
    pool.address,
    pool.baseToken.address,
    pool.quoteToken.address,
  );
  if (state.status === 'unsupported')
    return <CalculatorUnavailable pool={pool} reason={state.reason} />;

  const quoteUsd = quoteUsdOf(pool);
  if (!quoteUsd) return <CalculatorUnavailable pool={pool} reason="price" />;
  if (
    pool.priceInQuote &&
    Math.abs(currentPrice(state) / pool.priceInQuote - 1) > PRICE_TOLERANCE
  )
    return <CalculatorUnavailable pool={pool} reason="mismatch" />;
  if (!(state.liquidity > 0))
    return <CalculatorUnavailable pool={pool} reason="liquidity" />;

  const [history, averageVolume] = await Promise.all([
    getPoolPriceHistory(pool.network.id, pool.address).catch(() => null),
    getPoolAverageDailyVolume(
      pool.network.id,
      pool.address,
      pool.createdAt,
    ).catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <RangeCalculator
        state={state}
        baseSymbol={pool.baseToken.symbol}
        quoteSymbol={pool.quoteToken.symbol}
        quoteUsd={quoteUsd}
        volume24hUsd={pool.volumeUsd.h24}
        volume7dAvgUsd={averageVolume}
        history={history}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <OnChainInputs pool={pool} state={state} quoteUsd={quoteUsd} />

        <AssumptionsAndRisks quoteSymbol={pool.quoteToken.symbol} />
      </div>
    </div>
  );
}
