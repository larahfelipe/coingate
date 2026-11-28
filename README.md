# coingate

Market data, on-chain DEX analytics and DeFi TVL in one place. Built on Next.js 16 with Cache Components, React 19, TanStack Query/Table/Virtual, Tailwind CSS 4, zod and lightweight-charts.

## Features

| Route                      | What it shows                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/coins`                   | Global market summary, market-cap dominance, trending coins, top gainers and losers, a category filter and a live, sortable and virtualized coin table with a watchlist. |
| `/coins/[id]`              | Price and market-cap charts, period performance, ATH/ATL, supply, FDV, TVL ratios, exchange markets with spread and ±2% depth, DEX pools, contracts and links.           |
| `/categories`              | Coin categories by market cap, 24h change and volume.                                                                                                                    |
| `/exchanges`               | Centralized exchanges by trust score with normalized and reported volume.                                                                                                |
| `/exchanges/[id]`          | Exchange stats, a 90-day volume chart and its markets.                                                                                                                   |
| `/dex`                     | Trending, new and top pools, globally or per network.                                                                                                                    |
| `/dex/[network]/[address]` | Pool candles (15m to 1d), activity by timeframe, buy/sell pressure, live trades and token contracts.                                                                     |
| `/defi`                    | DeFi TVL history, chain shares and top protocols, optionally filtered by chain.                                                                                          |

Search opens with <kbd>⌘K</kbd>, <kbd>Ctrl K</kbd> or <kbd>/</kbd> and looks up coins, exchanges and pools.

## Data sources

All figures come from public APIs and are validated with zod before use. Values that a source does not report are shown as `—`, and nothing is estimated in their place. Each section links to the source page so you can verify its numbers.

| Source                                                 | Used for                                      |
| ------------------------------------------------------ | --------------------------------------------- |
| [CoinGecko](https://docs.coingecko.com)                | Coins, charts, categories, exchanges, tickers |
| [GeckoTerminal](https://www.geckoterminal.com/dex-api) | DEX networks, pools, OHLCV, trades            |
| [DefiLlama](https://api-docs.defillama.com)            | Chain and protocol TVL                        |

A few values are derived, and the UI labels them as such:

- Volume / market cap
- Share of circulating supply
- Market cap / TVL
- Dominance of "Others"
- Change over a chart's range
- Exchange volume in USD, converted at the current BTC price

## Getting started

Requires Node.js 24 and pnpm.

```bash
pnpm install
cp .env.example .env.local   # optional
pnpm dev
```

### Environment

| Variable             | Default | Description                                                                         |
| -------------------- | ------- | ----------------------------------------------------------------------------------- |
| `COINGECKO_API_KEY`  | —       | Optional. Raises CoinGecko rate limits. Without a key, the public endpoint is used. |
| `COINGECKO_API_PLAN` | `demo`  | `demo` or `pro`. With `pro` and a key, requests go to `pro-api.coingecko.com`.      |

GeckoTerminal and DefiLlama need no key.

## Architecture

```
src/
  app/            routes, metadata and API route handlers (/api/*)
  server/         upstream clients: zod schemas, mappers, cached fetchers (server-only)
  features/       route-level modules (markets, coin, exchanges, dex, defi, ...)
  components/     shared UI: data display, charts, data-table, layout, ui primitives
  hooks/ lib/     client hooks, formatting, API client, site config
  types/          domain types shared by server and client
```

- **Server first.** Pages are Server Components that stream each data section behind its own `Suspense` boundary and error boundary. If one upstream fails, only that section degrades and offers a retry.
- **Caching.** Fetchers use `'use cache'` with `cacheLife` profiles from `src/server/cache.ts`: about 1 minute for live data, about 5 minutes for frequently changing data, and about 1 hour for slow-changing data. Transient upstream errors (429/5xx) are retried with backoff and honour `Retry-After`.
- **Client refresh.** TanStack Query handles infinite scroll and live refresh (coin table, charts, pool trades) through the app's own `/api/*` route handlers. API keys never reach the browser.
- **URL state.** Filters, sorting and search on the coin table live in the URL via nuqs.

## Scripts

| Command                               | Purpose                                         |
| ------------------------------------- | ----------------------------------------------- |
| `pnpm dev`                            | Development server (Turbopack)                  |
| `pnpm build` / `pnpm start`           | Production build and server                     |
| `pnpm lint` / `pnpm lint:fix`         | ESLint                                          |
| `pnpm prettier` / `pnpm prettier:fix` | Prettier check / write                          |
| `pnpm typecheck`                      | Generates route types, then runs `tsc --noEmit` |
