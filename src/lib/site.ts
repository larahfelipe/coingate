export const SITE = {
  name: 'coingate',
  description:
    'Crypto market data, DEX and liquidity pool analytics, and DeFi TVL, sourced from CoinGecko, GeckoTerminal, DefiLlama and on-chain reads.',
} as const;

export const NAV_ITEMS = [
  { href: '/coins', label: 'Coins' },
  { href: '/categories', label: 'Categories' },
  { href: '/exchanges', label: 'Exchanges' },
  { href: '/dex', label: 'DEX' },
  { href: '/pools', label: 'Pools' },
  { href: '/defi', label: 'DeFi' },
] as const;

export const SOURCES = {
  CoinGecko: {
    name: 'CoinGecko',
    href: 'https://www.coingecko.com',
    coin: (id: string) =>
      `https://www.coingecko.com/en/coins/${encodeURIComponent(id)}`,
    exchange: (id: string) =>
      `https://www.coingecko.com/en/exchanges/${encodeURIComponent(id)}`,
    category: (id: string) =>
      `https://www.coingecko.com/en/categories/${encodeURIComponent(id)}`,
  },
  GeckoTerminal: {
    name: 'GeckoTerminal',
    href: 'https://www.geckoterminal.com',
    pool: (network: string, address: string) =>
      `https://www.geckoterminal.com/${encodeURIComponent(network)}/pools/${encodeURIComponent(address)}`,
    network: (network: string) =>
      `https://www.geckoterminal.com/${encodeURIComponent(network)}/pools`,
  },
  DefiLlama: {
    name: 'DefiLlama',
    href: 'https://defillama.com',
    chains: 'https://defillama.com/chains',
    chain: (name: string) =>
      `https://defillama.com/chain/${encodeURIComponent(name)}`,
    protocol: (slug: string) =>
      `https://defillama.com/protocol/${encodeURIComponent(slug)}`,
  },
} as const;

export type SourceName = keyof typeof SOURCES;
