import { isFiniteNumber } from './format';

// Returns circulating supply as a percentage of max supply clamped to [0, 100],
// or null when max supply is infinite, absent, or non-positive.
export function circulatingShare(
  circulatingSupply: number | null | undefined,
  maxSupply: number | null | undefined,
  maxSupplyInfinite = false,
): number | null {
  if (
    maxSupplyInfinite ||
    !isFiniteNumber(circulatingSupply) ||
    !isFiniteNumber(maxSupply) ||
    circulatingSupply < 0 ||
    maxSupply <= 0
  ) {
    return null;
  }
  return Math.min(Math.max((circulatingSupply / maxSupply) * 100, 0), 100);
}
