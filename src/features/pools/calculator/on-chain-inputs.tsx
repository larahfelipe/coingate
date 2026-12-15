import { ChevronDown } from 'lucide-react';

import { Section } from '@/components/data/section';
import { StatRow } from '@/components/data/stat';
import {
  formatCompact,
  formatFeeTier,
  formatInteger,
  formatPercent,
  formatPrice,
  formatTokenPrice,
} from '@/lib/format';
import { SOURCES } from '@/lib/site';
import { type ConcentratedPoolState, type Pool } from '@/types';

import { currentPrice, lpFeeRate } from './liquidity-math';

const FEE_TOLERANCE = 1e-6;

const protocolFeeLabel = ({ protocolFeeShare }: ConcentratedPoolState) => {
  const describe = (share: number) =>
    share === 0 ? 'Off' : `${formatPercent(share * 100)} of swap fees`;
  return protocolFeeShare.base === protocolFeeShare.quote
    ? describe(protocolFeeShare.base)
    : null;
};

export function OnChainInputs({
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
          label={`${pool.quoteToken.symbol} price`}
          value={formatPrice(quoteUsd)}
          hint="USD price of the quote token reported by GeckoTerminal, used to size the deposit."
        />
      </dl>

      <details className="group border-t py-2.5">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">
            Show contract internals (ticks & active liquidity)
          </span>

          <span className="hidden group-open:inline">
            Hide contract internals
          </span>

          <ChevronDown
            className="size-3.5 transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <dl className="mt-2 divide-y border-t">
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
        </dl>
      </details>
    </Section>
  );
}

export function AssumptionsAndRisks({ quoteSymbol }: { quoteSymbol: string }) {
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
