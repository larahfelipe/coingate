import { z } from 'zod';

import { slugParam } from '@/server/schema';

export const DEX_TABS = ['trending', 'new', 'top'] as const;

export type DexTab = (typeof DEX_TABS)[number];

const dexParamsSchema = z.object({
  network: slugParam
    .transform((value) => value.toLowerCase())
    .optional()
    .catch(undefined),
  tab: z.enum(DEX_TABS).catch('trending'),
});

export const parseDexParams = (
  params: Record<string, string | string[] | undefined>,
): { network?: string; tab: DexTab } => {
  const { network, tab } = dexParamsSchema.parse({
    network: params.network,
    tab: params.tab ?? 'trending',
  });
  return { network, tab: tab === 'top' && !network ? 'trending' : tab };
};

export const dexHref = ({
  network,
  tab,
}: {
  network?: string;
  tab?: DexTab;
}) => {
  const query = new URLSearchParams();
  if (network) query.set('network', network);
  if (tab && tab !== 'trending') query.set('tab', tab);
  const search = query.toString();
  return search ? `/dex?${search}` : '/dex';
};
