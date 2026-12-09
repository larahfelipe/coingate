// GeckoTerminal's pool lists leave out pool_fee_percentage, but end each pool
// name with the fee, as in "WETH / USDC 0.05%", and its pool endpoint reports
// the same value. The fee is read only when the name is exactly
// "<base symbol> / <quote symbol> <fee>%", built from the pool's own tokens,
// so pools with more tokens or names of any other shape get no fee rather
// than a guessed one.
const NAME_WITH_FEE = /^(.+) (\d+(?:\.\d+)?)%$/;

// Fees in GeckoTerminal's names were at most 1%. The cap leaves room for higher
// tiers, while a value above it is more likely a misread than a fee and would
// inflate the estimated fee APR.
const MAX_FEE_PERCENT = 10;

export const feeFromPoolName = (
  name: string,
  baseSymbol: string | undefined,
  quoteSymbol: string | undefined,
): number | null => {
  if (!baseSymbol || !quoteSymbol) return null;

  const match = NAME_WITH_FEE.exec(name);
  if (!match || match[1] !== `${baseSymbol} / ${quoteSymbol}`) return null;

  const fee = Number(match[2]);
  return fee > 0 && fee <= MAX_FEE_PERCENT ? fee : null;
};
