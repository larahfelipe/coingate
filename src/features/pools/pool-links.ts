export const TVL_FLOORS = {
  any: { label: 'Any', value: 0 },
  '10k': { label: '$10K+', value: 10_000 },
  '100k': { label: '$100K+', value: 100_000 },
  '1m': { label: '$1M+', value: 1_000_000 },
} as const;

export type TvlFloor = keyof typeof TVL_FLOORS;

export const DEFAULT_TVL_FLOOR: TvlFloor = '100k';

export const poolsHref = ({
  network,
  page = 1,
  tvl = DEFAULT_TVL_FLOOR,
}: {
  network?: string;
  page?: number;
  tvl?: TvlFloor;
}) => {
  const query = new URLSearchParams();
  if (network) query.set('network', network);
  if (network && page > 1) query.set('page', String(page));
  if (tvl !== DEFAULT_TVL_FLOOR) query.set('tvl', tvl);
  const search = query.toString();
  return search ? `/pools?${search}` : '/pools';
};

export const lpPoolHref = (network: string, address: string) =>
  `/pools/${network}/${address}`;
