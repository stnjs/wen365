<h1 align="center">Wen365</h1>

<p align="center">
  A full-stack crypto-portfolio tracker. Sign in with your wallet, see your tokens across five EVM chains, watch the value move over time, and count down to the day each lot turns long-term.
</p>

<p align="center">
  <a href="https://github.com/stnjs/wen365/actions/workflows/ci.yml"><img src="https://github.com/stnjs/wen365/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/stnjs/wen365?color=blue" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="https://www.wen365.xyz/"><strong>Live demo →</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/landing-page.png" alt="Wen365 landing page" width="820" />
</p>

> **No wallet?** The live demo has a one-click "Explore Demo" button that loads the dashboard with deterministic fixture data — every chart and table is real, only the wallet is fake.

---

## What it does

- **SIWE wallet auth.** Sign-In with Ethereum (EIP-4361) via Reown AppKit + Wagmi + Viem. Server-side nonce, signature verification, and an encrypted session cookie.
- **Multi-chain portfolio.** Aggregates token balances and USD values across **Ethereum, Base, Arbitrum, Optimism, and Polygon** through the Alchemy API. Dust and known-spam tokens filtered out at the seam.
- **Daily snapshots.** A Vercel Cron writes one `portfolio_snapshots` row per Wallet per day to Supabase, which powers the value-over-time chart and 24-hour delta.
- **Holding-period tracking.** Many tax regimes treat crypto held longer than a year differently. Wen365 replays each Token's transfer history into FIFO Lots and dates each Lot's Long-term date (one year and a day after purchase). A dashboard card splits the Portfolio's value into long-term now, within 90 days, later and no date, and lists the Lots that turn long-term next. The Holding period page shows the next twelve months on a timeline and every Token's Lots in a table, each with its purchase date, Long-term date and days left. Each Lot links to a Block explorer, where the arrival that dates it can be checked. Units the history cannot explain show as "date unknown", never with an invented date.

## Why it exists

This is a personal project — my playground for trying new tools, AI coding workflows, and architectural ideas worth writing down. It is **not** a production financial service.

If you're a recruiter or reviewer, the things probably worth your time are:

- **The ADRs in [`docs/adr/`](./docs/adr/)** — short, dated records of the architectural decisions that shape the codebase (CSR-only, TanStack Query for remote state, DTO contracts at the boundary, domain error taxonomy, repository pattern, the shared Network registry, the holding-period tracker, and Data providers behind ports).
- **[`CONTEXT.md`](./CONTEXT.md)** — the project's domain vocabulary. Code, commits, and conversations all use the same terms.
- **[`AGENTS.md`](./AGENTS.md)** — the entry point for AI coding agents (Claude Code, Codex, Cursor, Copilot), with per-area guides in [`server/`](./server/AGENTS.md), [`app/`](./app/AGENTS.md), and [`test/`](./test/AGENTS.md). Doubles as a fast onboarding doc for a human.

## Tech stack

| Layer           | Technology                  | Why                                                            |
| --------------- | --------------------------- | -------------------------------------------------------------- |
| Framework       | Nuxt 4 + Vue 3              | Full-stack framework with file-based routing and auto-imports  |
| Language        | TypeScript (strict)         | End-to-end type safety; `any` needs a reason                   |
| UI              | Nuxt UI 4 + Tailwind CSS 4  | Design-token-driven components with first-class dark mode      |
| Auth            | SIWE + nuxt-auth-utils      | Decentralised wallet auth with encrypted server sessions       |
| Wallet          | Reown AppKit + Wagmi + Viem | Multi-wallet support (MetaMask, WalletConnect, Coinbase, …)    |
| Blockchain data | Alchemy API                 | Token balances, prices and transfer history across EVM chains  |
| Database        | Supabase (PostgreSQL)       | Wallet registry, daily portfolio snapshots and spent nonces    |
| Validation      | Zod                         | Runtime schema validation at every API boundary                |
| Data fetching   | TanStack Vue Query          | Declarative async state management, caching, and request dedup |
| Visualisation   | Unovis                      | Portfolio value-over-time and allocation charts                |
| Testing         | Vitest + @nuxt/test-utils   | Unit, Nuxt-env and production-build test suites                |
| Deployment      | Vercel                      | Production hosting + Cron triggers                             |

## Architecture

```
app/                          Client (Nuxt 4 / Vue 3)
├── pages/                    Landing, dashboard and Holding period routes (CSR-only, see ADR-0001)
├── components/               UI components (charts, tables, wallet)
├── composables/queries/      TanStack Query hooks (see ADR-0002)
├── config/                   Reown / Wagmi / SIWE configuration
├── layouts/                  Landing and dashboard shells
├── plugins/                  TanStack Query, Wagmi and the Buffer polyfill
└── utils/                    Demo fixtures, formatters

server/                       Server (Nitro)
├── api/auth/                 SIWE: nonce, verify, session, signout
├── api/portfolio/            Portfolio, snapshot history and FIFO Lots per Token (see ADR-0007)
├── api/cron/                 Daily snapshot job (Vercel Cron)
├── api/health.get.ts         Health probe (reads version from package.json)
├── repos/                    Repository pattern over Supabase (see ADR-0005)
├── providers/                Data provider ports (balances, transfers) and the Alchemy adapter (see ADR-0008)
├── services/                 Business logic (portfolio, snapshot, Lots)
├── mappers/                  Alchemy → DTO translation (see ADR-0003)
├── errors/                   Domain error taxonomy + HTTP edge (see ADR-0004)
├── constants/                Token blocklist and the known-Token list (see ADR-0007)
└── utils/                    Validation, retry, structured logging

shared/                       Shared between client and server
├── config/networks.ts        Single source of truth for the 5 EVM chains (see ADR-0006)
├── types/                    DTOs auto-imported by Nuxt 4
└── utils/holdingPeriod.ts    The Long-term date rule (see ADR-0007)

docs/adr/                     Architecture Decision Records
test/
├── unit/                     Pure unit tests (Node env)
├── nuxt/                     Component & composable tests (Nuxt env)
└── e2e/                      Production-build checks in Google Chrome (Node env)
```

### Authentication flow

1. Client requests a one-time nonce from `/api/auth/nonce`.
2. User signs an EIP-4361 message with their wallet via Reown AppKit.
3. Server verifies the signature: it recovers an ordinary wallet's signer itself, and asks a public RPC whether a smart contract wallet's contract accepts the signature. The message must name a supported Network.
4. Server records the nonce as spent in Supabase, so a signed message signs in once: sending it again answers 400, even within the nonce's five minutes.
5. An encrypted session cookie is issued, bound to the Wallet Address and chain. The server accepts it for seven days from the sign-in, then answers 401 until the Wallet signs in again.
6. Protected routes check that the path Address matches the Session Address — otherwise 403.

### Data pipeline

1. `GET /api/portfolio/:address` paginates Alchemy across the five active chains, deduplicates, enriches native-token metadata, drops sub-$0.50 dust, and returns a Zod-validated `PortfolioDto`.
2. `GET /api/cron/snapshot` runs once a day (Vercel Cron, `0 0 * * *`) and persists each Wallet's current `PortfolioDto` as a row in Supabase's `portfolio_snapshots`.
3. `GET /api/portfolio/:address/history?days=N` reads those rows back and returns the value-over-time series for the chart.
4. `GET /api/portfolio/:address/lots` reads each Network's transfer history for the Portfolio's Tokens and their known-Token list contracts on other Networks (Alchemy Transfers API, at most 10 pages per list), replays it into FIFO Lots per Token per Network, carries dates across a bridge when a send and an arrival match, and squares the Lots with the live balance. Each dated Lot names the transaction its date comes from. One IP address may read it 10 times a minute; the next read answers 429 with a `Retry-After` header. Nothing is stored (ADR-0007).
5. The client uses TanStack Query to cache, refetch, and dedupe — no Pinia store for remote data (ADR-0002).

## Running locally

### Prerequisites

- Node.js 26 (the line in `.nvmrc`; `engines.node` accepts 22.22.3+, 24.15.0+ and 26+)
- pnpm 10+ (`packageManager` pins 10.14.0)
- Google Chrome — `pnpm test` drives it for the production-build check in `test/e2e/`
- An EVM wallet (MetaMask, Rabby, …) — only needed if you want to test real wallet auth; the demo mode works without one.

### Setup

```bash
git clone https://github.com/stnjs/wen365.git
cd wen365
pnpm install
cp env.example .env
```

Fill in the required environment variables in `.env`:

| Variable                | Description                          | Where to get it                            |
| ----------------------- | ------------------------------------ | ------------------------------------------ |
| `REOWN_PROJECT_ID`      | Reown AppKit project ID              | [cloud.reown.com](https://cloud.reown.com) |
| `ALCHEMY_API_KEY`       | Alchemy API key                      | [alchemy.com](https://www.alchemy.com/)    |
| `SUPABASE_URL`          | Supabase project URL                 | [supabase.com](https://supabase.com/)      |
| `SUPABASE_KEY`          | Supabase anon key                    | Supabase dashboard                         |
| `SUPABASE_SECRET_KEY`   | Supabase service-role key            | Supabase dashboard                         |
| `NUXT_SESSION_PASSWORD` | Session encryption key (32+ chars)   | `openssl rand -hex 32`                     |
| `CRON_SECRET`           | CRON endpoint protection (16+ chars) | `openssl rand -hex 32`                     |
| `NUXT_DATA_PROVIDER`    | Data provider, optional (`alchemy`)  | Defaults to `alchemy`; see ADR-0008        |

Create the Supabase tables and the function that sign-in needs with [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md). The demo mode works without them.

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

```bash
pnpm dev          # Dev server on :3000
pnpm build        # Production build
pnpm test         # All tests (unit, Nuxt env and the production-build check)
pnpm test:unit    # Unit tests and the production-build check
pnpm test:nuxt    # Nuxt-env tests only
pnpm lint         # ESLint
pnpm type-check   # vue-tsc strict check
pnpm format       # Prettier
pnpm known-tokens # Rewrite the known-Token list from CoinGecko, then review the diff
```

## Testing

There are two Vitest projects, split by what they need:

- **`test/unit/`** — pure functions, services, repos, mappers, error helpers. Runs in plain Node, mocks at the seam (Alchemy, Supabase). Fast.
- **`test/nuxt/`** — composables and components that need Nuxt's auto-imports, `useState`, or component mounting. Runs in `@nuxt/test-utils` env.

`test/e2e/` runs with the unit project: it builds the app for production and reads it in Google Chrome, for bugs only a production bundle shows, such as a polyfill the bundler drops.

CI runs `pnpm format:check && pnpm lint && pnpm type-check && pnpm test run` on every PR and push to `main`. See [`.github/workflows/ci.yml`](./.github/workflows/ci.yml).

## Deployment

Deployed to [www.wen365.xyz](https://www.wen365.xyz/) on Vercel. The Vercel Cron schedule lives in [`vercel.json`](./vercel.json) and triggers `/api/cron/snapshot` daily at 00:00 UTC.

When a PR is merged or closed, [`cleanup-previews.yml`](./.github/workflows/cleanup-previews.yml) deletes its Vercel preview deployments. It needs a `VERCEL_TOKEN` repo secret. Production deployments are pruned by the project's Deployment Retention Policy instead.

## Roadmap

Next things I'd build, in rough order:

- **Multi-Wallet aggregation** — track several Addresses under one Session.
- **NFT line in the Portfolio** — alongside fungible Tokens.
- **Push notifications** — opt-in alerts when a Portfolio crosses a threshold.

## License

[MIT](./LICENSE) — Copyright (c) 2026 Son Tung Nong.
