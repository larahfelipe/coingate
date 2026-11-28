export type ConcentratedPoolState = {
  protocol: 'Uniswap V3';
  chainName: string;
  contractUrl: string;
  baseIsToken0: boolean;
  baseDecimals: number;
  quoteDecimals: number;
  feeRate: number;
  protocolFeeShare: { base: number; quote: number };
  tickSpacing: number;
  tick: number;
  sqrtPrice: number;
  liquidity: number;
  fetchedAt: number;
};

export type PoolStateUnsupportedReason =
  'network' | 'contract' | 'uninitialized';

export type PoolStateResult =
  | ({ status: 'supported' } & ConcentratedPoolState)
  | { status: 'unsupported'; reason: PoolStateUnsupportedReason };
