import { cache } from 'react';

import { getPool } from '@/server/geckoterminal/api';
import { UpstreamError } from '@/server/http';
import { addressParam, slugParam } from '@/server/schema';
import { type Pool } from '@/types';

type PoolResult =
  | { status: 'found'; pool: Pool }
  | { status: 'not-found' }
  | { status: 'rate-limited' };

const fetchPool = cache(
  async (network: string, address: string): Promise<PoolResult> => {
    const parsedNetwork = slugParam.safeParse(network);
    const parsedAddress = addressParam.safeParse(address);
    if (!parsedNetwork.success || !parsedAddress.success)
      return { status: 'not-found' };

    try {
      const pool = await getPool(parsedNetwork.data, parsedAddress.data);
      return pool ? { status: 'found', pool } : { status: 'not-found' };
    } catch (error) {
      if (error instanceof UpstreamError && error.status === 429)
        return { status: 'rate-limited' };
      throw error;
    }
  },
);

export async function loadPool(
  params: Promise<{ network: string; address: string }>,
): Promise<PoolResult> {
  const { network, address } = await params;
  return fetchPool(network, address);
}
