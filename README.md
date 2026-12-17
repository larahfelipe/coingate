# coingate

Market data, on-chain DEX analytics, liquidity pool estimates and DeFi TVL in one place. Built on Next.js 16 with Cache Components, React 19, TanStack Query/Table/Virtual, Tailwind CSS 4, zod and lightweight-charts.

## Features

| Route                        | What it shows                                                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/coins`                     | Global market summary, market-cap dominance, trending coins, top gainers and losers, a category filter and a live, sortable and virtualized coin table with a watchlist. |
| `/coins/[id]`                | Price and market-cap charts, period performance, ATH/ATL, supply, FDV, TVL ratios, exchange markets with spread and ±2% depth, DEX pools, contracts and links.           |
| `/categories`                | Coin categories by market cap, 24h change and volume.                                                                                                                    |
| `/exchanges`                 | Centralized exchanges by trust score with reported 24h volume in BTC and a USD estimate.                                                                                 |
| `/exchanges/[id]`            | Exchange stats, a 90-day volume chart and its markets.                                                                                                                   |
| `/dex`                       | Trending and new pools, globally or per network, and per network the pools with the most 24h transactions.                                                               |
| `/dex/[network]/[address]`   | Pool candles (15m to 1d), activity by timeframe, buy/sell pressure, live trades and token contracts.                                                                     |
| `/pools`                     | Highest-volume pools per network, or across the five most active networks, with fee tier, TVL, volume, volume / TVL, age, and estimated 24h fees and fee APR.            |
| `/pools/[network]/[address]` | Reported fees and pool-wide estimates. For Uniswap V3 pools on supported networks, a concentrated liquidity range calculator built on on-chain data.                     |
| `/defi`                      | DeFi TVL history, chain shares and top protocols, optionally filtered by chain.                                                                                          |

Search opens with <kbd>⌘K</kbd>, <kbd>Ctrl K</kbd> or <kbd>/</kbd> and looks up coins, exchanges and pools.

## Data sources

All figures come from public APIs and are validated with zod before use. Values that a source does not report are shown as `—`, and nothing is estimated in their place. Each section links to the source page so you can verify its numbers.

| Source                                                             | Used for                                                                                             |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [CoinGecko](https://docs.coingecko.com)                            | Coins, charts, categories, exchanges, tickers                                                        |
| [GeckoTerminal](https://www.geckoterminal.com/dex-api)             | DEX networks, pools, OHLCV, trades                                                                   |
| [DefiLlama](https://api-docs.defillama.com)                        | Chain and protocol TVL                                                                               |
| EVM JSON-RPC ([PublicNode](https://www.publicnode.com) by default) | Uniswap V3 pool state: price, active liquidity, fee tier, protocol fee, tick spacing, token decimals |

A few values are derived, and the UI labels them as such:

- Volume / market cap
- Circulating share of max supply
- Dominance of "Others" (100% minus the top three)
- Change over a chart's range
- Exchange volume in USD, converted at the current BTC price
- Pool volume / TVL and the 7-day average daily volume
- DeFi 1d and 7d TVL changes, from DefiLlama's daily history, and each chain's share of the summed chain TVL

### Freshness

Fetchers cache responses and refresh them in the background: about every 2 minutes for prices, DEX pool lists, pool details and trades; every 10 minutes for multi-day charts, the pool explorer, exchanges, categories and TVL; and every hour for search results, exchange volume history and the network list. Sections show when their data was fetched, and sources may cache their own data before that. While a page is open, the coin table (first three pages), the 1-day coin chart, short-interval pool charts (15m and 1h) and pool trades refresh every 2 minutes, while 4h and 1d pool charts refresh every 10 minutes. Background polling pauses automatically on upstream errors and can be resumed manually.

### Pool estimates

Estimates carry an `est.` tag, and each one states its formula where it is shown.

- **Pool-wide:** est. 24h fees = 24h volume × fee tier. Est. fee APR = daily fees × 365 ÷ TVL. Both use the full fee tier, so they overstate LP earnings on DEXes that keep part of the fee, and they exclude token incentives. APY is not shown, because fees are not reinvested automatically.
- **Range calculator:**
  - Your daily fees = daily volume × LP fee × your liquidity ÷ (active liquidity + your liquidity), counted only while the current price is inside your range.
  - The LP fee is the fee tier minus the larger of the pool's two protocol fee shares.
  - The calculator also shows 30-day time in range from hourly closes, and position value vs holding at different prices.
  - It runs only when the pool reports the network's Uniswap V3 factory and that factory's `getPool(token0, token1, fee)` returns the pool's address, its tokens match GeckoTerminal's, and its on-chain price is within 10% of GeckoTerminal's. Otherwise no estimate is shown. On-chain reads use JSON-RPC 2.0 batching (two batch requests for a supported pool, or one batch to rule out non-V3 contracts).
  - Supported networks: Ethereum, Arbitrum, OP Mainnet, Polygon, Base, BNB Chain and Avalanche.

## Getting started

Requires Node.js 24 and pnpm.

```bash
pnpm install
cp .env.example .env.local   # optional
pnpm dev
```

### Environment

| Variable             | Default    | Description                                                                                                                                                                                                                                                                   |
| -------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COINGECKO_API_KEY`  | —          | Optional. Raises CoinGecko rate limits. Without a key, the public endpoint is used.                                                                                                                                                                                           |
| `COINGECKO_API_PLAN` | `demo`     | `demo` or `pro`. With `pro` and a key, requests go to `pro-api.coingecko.com`.                                                                                                                                                                                                |
| `RPC_URL_*`          | PublicNode | Optional HTTPS JSON-RPC endpoint per network for on-chain pool reads: `RPC_URL_ETH`, `RPC_URL_ARBITRUM`, `RPC_URL_OPTIMISM`, `RPC_URL_POLYGON_POS`, `RPC_URL_BASE`, `RPC_URL_BSC`, `RPC_URL_AVAX`. Public endpoints are rate limited, so use your own for production traffic. |

GeckoTerminal and DefiLlama need no key. GeckoTerminal's free API allows 10 calls a minute. A pool page with a cold cache uses up to 6 of them, 3 for the network list, which is then cached for an hour. Opening several pools in quick succession can reach the limit, and pool pages then say so and offer a retry.

## Architecture

```
src/
  app/            routes, metadata and API route handlers (/api/*)
  server/         upstream clients: zod schemas, mappers, cached fetchers, on-chain reads (server-only)
  features/       route-level modules (markets, coin, exchanges, dex, pools, defi, ...)
  components/     shared UI: data display, charts, data-table, layout, ui primitives
  hooks/ lib/     client hooks, formatting, API client, site config
  types/          domain types shared by server and client
```

- **Server first.** Pages are Server Components that stream each data section behind its own `Suspense` boundary and error boundary. If one upstream fails, only that section degrades and offers a retry.
- **Caching.** Fetchers use `'use cache'` with `cacheLife` profiles from `src/server/cache.ts`: about 2 minutes for live data, about 10 minutes for frequently changing data, and about 1 hour for slow-changing data. Transient upstream errors (5xx) are retried with backoff and honour `Retry-After`. A 429 is retried only when `Retry-After` is 4 seconds or less. Otherwise requests to that host pause until `Retry-After` passes, or for a minute without one.
- **Client refresh and code splitting.** TanStack Query handles infinite scroll and live refresh (coin table, charts, pool trades) through the app's own `/api/*` route handlers, which set `Cache-Control` headers aligned with server cache lifetimes. API keys never reach the browser. Chart rendering (`lightweight-charts`) and the search command panel are lazy-loaded client chunks.
- **URL state.** Filters, sorting and search on the coin table live in the URL via nuqs.

## Scripts

| Command                               | Purpose                                         |
| ------------------------------------- | ----------------------------------------------- |
| `pnpm dev`                            | Development server (Turbopack)                  |
| `pnpm build` / `pnpm start`           | Production build and server                     |
| `pnpm lint` / `pnpm lint:fix`         | ESLint                                                            |
| `pnpm prettier` / `pnpm prettier:fix` | Prettier check / write                                            |
| `pnpm test`                           | Node.js unit tests for math, formatting, parsing, RPC and mappers |
| `pnpm typecheck`                      | Generates route types, then runs `tsc --noEmit`                   |
