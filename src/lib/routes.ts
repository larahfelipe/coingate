const encodeSegment = (value: string) => {
  if (value === '.' || value === '..') {
    return '%2e'.repeat(value.length);
  }
  return encodeURIComponent(value);
};

export const coinHref = (id: string) => `/coins/${encodeSegment(id)}`;

export const exchangeHref = (id: string) => `/exchanges/${encodeSegment(id)}`;

export const dexPoolHref = (network: string, address: string) =>
  `/dex/${encodeSegment(network)}/${encodeSegment(address)}`;

export const lpPoolHref = (network: string, address: string) =>
  `/pools/${encodeSegment(network)}/${encodeSegment(address)}`;

export const defiHref = (chain?: string) =>
  chain ? `/defi?chain=${encodeURIComponent(chain)}` : '/defi';
