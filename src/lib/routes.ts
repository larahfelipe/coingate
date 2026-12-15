export const coinHref = (id: string) => `/coins/${encodeURIComponent(id)}`;

export const exchangeHref = (id: string) =>
  `/exchanges/${encodeURIComponent(id)}`;

export const dexPoolHref = (network: string, address: string) =>
  `/dex/${encodeURIComponent(network)}/${encodeURIComponent(address)}`;

export const lpPoolHref = (network: string, address: string) =>
  `/pools/${encodeURIComponent(network)}/${encodeURIComponent(address)}`;

export const defiHref = (chain?: string) =>
  chain ? `/defi?chain=${encodeURIComponent(chain)}` : '/defi';
