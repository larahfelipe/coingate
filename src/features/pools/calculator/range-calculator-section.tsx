import { connection } from 'next/server';

import { Calculator } from 'lucide-react';

import { Section } from '@/components/data/section';
import { EmptyState } from '@/components/data/states';
import {
  getUniswapV3PoolState,
  UNISWAP_V3_NETWORK_NAMES,
} from '@/server/chain/uniswap-v3';
import {
  getPoolAverageDailyVolume,
  getPoolPriceHistory,
} from '@/server/geckoterminal/api';
import { type Pool, type PoolStateUnsupportedReason } from '@/types';

import { type Volume7dStatus } from './calculator-utils';
import { currentPrice, type PoolMath } from './liquidity-math';
import { AssumptionsAndRisks, OnChainInputs } from './on-chain-inputs';
import { RangeCalculator } from './range-calculator';

const PRICE_TOLERANCE = 0.1;

type UnavailableReason =
  PoolStateUnsupportedReason | 'price' | 'mismatch' | 'liquidity';

const quoteUsdOf = (pool: Pool) => {
  if (
    pool.quotePriceUsd &&
    Number.isFinite(pool.quotePriceUsd) &&
    pool.quotePriceUsd > 0
  ) {
    return pool.quotePriceUsd;
  }
  if (
    pool.priceUsd &&
    Number.isFinite(pool.priceUsd) &&
    pool.priceUsd > 0 &&
    pool.priceInQuote &&
    Number.isFinite(pool.priceInQuote) &&
    pool.priceInQuote > 0
  ) {
    const derived = pool.priceUsd / pool.priceInQuote;
    return Number.isFinite(derived) && derived > 0 ? derived : null;
  }
  return null;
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
      return `The on-chain price differs from GeckoTerminal’s by more than ${PRICE_TOLERANCE * 100}%, so the inputs cannot be trusted. Try again in a few minutes.`;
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

const loadAverageVolume = async (
  pool: Pool,
): Promise<{ value: number | null; status: Volume7dStatus }> => {
  try {
    const value = await getPoolAverageDailyVolume(
      pool.network.id,
      pool.address,
      pool.createdAt,
    );
    return value !== null
      ? { value, status: 'ok' }
      : { value: null, status: 'too-new' };
  } catch {
    return { value: null, status: 'unavailable' };
  }
};

export async function RangeCalculatorSection({ pool }: { pool: Pool }) {
  await connection();

  const state = await getUniswapV3PoolState(
    pool.network.id,
    pool.address,
    pool.baseToken.address,
    pool.quoteToken.address,
  );
  if (state.status === 'unsupported') {
    return <CalculatorUnavailable pool={pool} reason={state.reason} />;
  }

  const quoteUsd = quoteUsdOf(pool);
  if (!quoteUsd) return <CalculatorUnavailable pool={pool} reason="price" />;

  const onChainPrice = currentPrice(state);
  if (
    !Number.isFinite(onChainPrice) ||
    !(onChainPrice > 0) ||
    (pool.priceInQuote &&
      pool.priceInQuote > 0 &&
      Math.abs(onChainPrice / pool.priceInQuote - 1) > PRICE_TOLERANCE)
  ) {
    return <CalculatorUnavailable pool={pool} reason="mismatch" />;
  }
  if (!(state.liquidity > 0)) {
    return <CalculatorUnavailable pool={pool} reason="liquidity" />;
  }

  const [history, averageVolume] = await Promise.all([
    getPoolPriceHistory(pool.network.id, pool.address).catch(() => null),
    loadAverageVolume(pool),
  ]);

  const poolMath: PoolMath = {
    baseDecimals: state.baseDecimals,
    quoteDecimals: state.quoteDecimals,
    tickSpacing: state.tickSpacing,
    sqrtPrice: state.sqrtPrice,
    liquidity: state.liquidity,
    feeRate: state.feeRate,
    protocolFeeShare: state.protocolFeeShare,
  };

  return (
    <div className="flex flex-col gap-6">
      <RangeCalculator
        pool={poolMath}
        baseSymbol={pool.baseToken.symbol}
        quoteSymbol={pool.quoteToken.symbol}
        quoteUsd={quoteUsd}
        volume24hUsd={pool.volumeUsd.h24}
        volume7dAvgUsd={averageVolume.value}
        volume7dStatus={averageVolume.status}
        history={history}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <OnChainInputs pool={pool} state={state} quoteUsd={quoteUsd} />

        <AssumptionsAndRisks quoteSymbol={pool.quoteToken.symbol} />
      </div>
    </div>
  );
}
