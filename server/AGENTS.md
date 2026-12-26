# server/ — Nitro API and services

Guidance for everything under `server/`. Root rules in [`../AGENTS.md`](../AGENTS.md) still apply.

Three ADRs shape this directory. Read them before writing server code:

- [ADR-0004](../docs/adr/0004-domain-error-taxonomy.md) — every throw below the HTTP edge is a `DomainError`. Handlers catch once and call `toHttp(err, event)`.
- [ADR-0005](../docs/adr/0005-repository-pattern-for-persistence.md) — services take `WalletRepo` / `SnapshotRepo` parameters, never `H3Event` or `SupabaseClient`. Handlers build repos with `reposFromEvent(event)`.
- [ADR-0008](../docs/adr/0008-data-provider-ports.md) — services read balances through a `BalanceSource` and transfer history through a `TransferSource`, never Alchemy directly. Handlers build both with `providersFromEvent(event)`. [ADR-0007](../docs/adr/0007-holding-period-tracker.md) covers how transfers become Lots.

## Layers

| Directory           | Role                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `server/api/`       | HTTP edge. Auth, validation, build repos, call services, `toHttp` on failure.                                             |
| `server/services/`  | Business logic and orchestration. Takes repo interfaces, never sees `H3Event`.                                            |
| `server/repos/`     | Persistence. Supabase adapters, plus in-memory adapters for the services' unit tests.                                     |
| `server/providers/` | Data provider ports and adapters: `BalanceSource`, `TransferSource`, `alchemy/`, in-memory sources, `providersFromEvent`. |
| `server/errors/`    | `DomainError` factories, `toHttp`, `wrapUpstream`.                                                                        |
| `server/mappers/`   | Pure functions turning Alchemy shapes into DTOs from `shared/types/`.                                                     |
| `server/utils/`     | Validation, retry, logging, formatting helpers.                                                                           |
| `server/config/`    | Active Network set, derived from the shared registry and narrowed by `SUPPORTED_NETWORKS` (ADR-0006).                     |
| `server/constants/` | Static data: the blacklisted-Token list and the known-Token list, which `pnpm known-tokens` writes (ADR-0007).            |
| `server/types/`     | Server-only types and Zod schemas (Alchemy response shapes live in `server/providers/alchemy/`, see ADR-0008).            |

## Handler shape

Copy this shape. The reference implementation is `server/api/portfolio/[walletAddress].get.ts`.

```typescript
import { reposFromEvent } from "@server/repos";
import { providersFromEvent } from "@server/providers";
import { toHttp } from "@server/errors";
import { requireOwnedAddress } from "@server/utils/requireOwnedAddress";

export default defineEventHandler(async (event): Promise<PortfolioDto> => {
  try {
    const walletAddress = await requireOwnedAddress(event);

    const { wallets, snapshots } = reposFromEvent(event);
    const { balances } = providersFromEvent(event); // throws `internal` on missing config
    return await getPortfolioWithDelta(walletAddress, balances, wallets, snapshots);
  } catch (err) {
    toHttp(err, event);
  }
});
```

- **Authenticate first.** Any user-facing route that touches a Wallet's data calls `requireOwnedAddress(event)` from `server/utils/requireOwnedAddress.ts`, which requires the Session, validates the path Address and returns it only when the Session's Wallet owns it: 401, then 400, then 403. Never copy those lines into a handler. The exception is `server/api/cron/snapshot.get.ts`, which has no Session and is guarded by the `CRON_SECRET` bearer token instead.
- **Spend the nonce once.** `server/api/auth/verify.post.ts` records the nonce with `nonces.spend` (`NonceRepo`, Supabase's `spend_nonce` from `docs/SUPABASE_SETUP.md`) after the signature holds and before `startSession`. A `false` answer is a replay and throws `preconditionFailed`. The nonce cookie stays valid until it expires, so this record is the only thing that stops a second sign-in with it.
- **Sign in through `startSession`.** `server/api/auth/verify.post.ts` writes the Session with `startSession(event, user)` from `server/utils/startSession.ts`, which begins a new Session so its seven-day lifetime (`runtimeConfig.session.maxAge`) counts from the sign-in. `setUserSession` alone would keep the age of the cookie a visitor already had.
- **Validate before doing work.** Use `validateParams` / `validateQuery` / `validateBody` from `server/utils/validation.ts` with Zod schemas (shared ones live in `server/types/common.ts`). They turn a `ZodError` into a `validation` DomainError with structured `details`. Don't hand-roll `getRouterParam` + `isAddress` checks.
- **Check required config** and throw `internal(...)` when it's missing: `providersFromEvent` does it for the Data provider's key. Never hardcode keys, and never read `alchemyApiKey` outside it.
- **Return DTOs** from `shared/types/` — never Alchemy or Supabase row shapes.

## Errors

Throw the most specific factory from `@server/errors`. Never `new Error(...)`, and never `createError` outside `server/errors/toHttp.ts`.

| Situation                                   | Factory                                                        | HTTP |
| ------------------------------------------- | -------------------------------------------------------------- | ---- |
| Resource doesn't exist                      | `notFound("Wallet", { details })`                              | 404  |
| Not authenticated                           | `unauthorized()`                                               | 401  |
| Authenticated but not allowed               | `forbidden(message)`                                           | 403  |
| Input shape invalid                         | `validation(message, { details })`                             | 400  |
| State not suitable (expired nonce, etc.)    | `preconditionFailed(message)`                                  | 400  |
| Upstream rate limit (HTTP 429 from Alchemy) | `rateLimited()` — via `wrapUpstream`                           | 503  |
| A caller over a route's own per-IP limit    | `tooManyRequests()` — via `limitLotsReads`, with `Retry-After` | 429  |
| Upstream failed otherwise                   | `upstreamFailed("alchemy", { cause })`                         | 502  |
| Programmer or configuration error           | `internal(message)`                                            | 500  |

Status codes come from `kind` in `toHttp.ts`; don't pick them yourself. If a new case truly fits no kind, add the kind and its mapping in the same change.

`toHttp` sends only a fixed, safe message per kind plus `details` as `data`. The raw `message` and `cause` are logged, never sent. So: put nothing secret in `details`, and don't add manual sanitizing in handlers.

```typescript
// ❌ raw Error below the edge
throw new Error(`Failed to register wallet: ${err.message}`);
// ❌ createError in a service or handler
throw createError({ statusCode: 404, statusMessage: "Wallet not found" });
// ❌ mapping upstream status codes by hand
if (err.statusCode === 429) throw createError({ statusCode: 503 });
```

## Upstream calls

- **External HTTP APIs (Alchemy):** wrap the call with `wrapUpstream("alchemy", () => fetchWithRetry(url, options))`, inside the adapter, as in `server/providers/alchemy/balanceSource.ts`. It turns 429 into `rateLimited` and anything else into `upstreamFailed`.
- **Supabase:** stays inside the `*.supabase.ts` repo adapters, which check the client's `error` result and throw `upstreamFailed("supabase", { cause })` themselves.
- Use `fetchWithRetry` / `withRetry` from `server/utils/retryUtils.ts` rather than writing retry loops. `fetchWithRetry` defaults to a 30s timeout and 3 attempts with exponential backoff.
- `GET /api/portfolio/:address/lots` counts each read per IP address with `server/utils/rateLimit.ts` after its auth and validation checks, so a read refused earlier uses no allowance; the 11th read in a minute throws `tooManyRequests` (429) with a `Retry-After` header. Counts live in one server copy's memory. The Portfolio route has no such limit yet (ADR-0007).
- `server/api/[...path].ts` answers 404 for any `/api` path no route owns; without it `ssr: false` would serve the app page with 200. A named route beats it.
- Every pagination or polling loop has a hard cap (see `MAX_PAGES` in `server/providers/alchemy/balanceSource.ts`).

## Logging

Use `logError` / `logWarn` / `logInfo` from `server/utils/logger.ts` — `(message, context)`. No bare `console.*`.

```typescript
logWarn("24h delta unavailable", { walletAddress, kind: err.kind, message: err.message });
```

- Never log API keys, session secrets, signatures, or full upstream payloads.
- `toHttp` already logs every DomainError with its path, kind, message, and cause, keeping only the scheme and host of any URL in the cause's message, since a failed fetch names its URL and Alchemy's holds the key. Only log before `toHttp` when you have context it lacks.
- For multi-step flows, generate a `requestId` with `crypto.randomUUID()` and put it in every log context so the steps can be correlated. `server/api/auth/verify.post.ts` shows both patterns.

## Data rules

- Keep Alchemy-shaped types and their parsing inside `server/providers/alchemy/`; only that folder and `providersFromEvent` may import it (ESLint enforces this). Adapters return provider-neutral types: DTOs from `shared/types/` when the client sees them, or the port's own server-only types, such as `TransferHistory` in `server/providers/transferSource.ts`, when only services do (ADR-0003, ADR-0008).
- Mappers are pure functions. Network I/O belongs in provider adapters and repos (plus the retry, logging, and Supabase-client helpers in `server/utils/`).
- Services are tested with `createInMemoryWalletRepo()` / `createInMemorySnapshotRepo()` — keep them free of `H3Event` so that stays possible.

## Reference files

- `server/api/portfolio/[walletAddress].get.ts` — handler shape
- `server/services/snapshot.service.ts` — service taking repo parameters, `compute24hDelta` degradation
- `server/providers/alchemy/balanceSource.ts` — upstream wrapping, retry, page cap
- `server/repos/` — repo interfaces with Supabase and in-memory adapters
- `server/providers/` — `BalanceSource` and `TransferSource` ports, Alchemy adapters, in-memory sources
- `server/utils/fifo.ts` — pure, bigint FIFO replay of transfers into Lots
- `server/mappers/portfolio.mapper.ts` — mapper pattern
