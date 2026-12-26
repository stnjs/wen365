---
pr: 59
path: full
---

## Contract

| AC   | Result    | Pattern |
| ---- | --------- | ------- |
| AC-1 | delivered |         |
| AC-2 | delivered |         |
| AC-3 | delivered |         |
| AC-4 | delivered |         |
| AC-5 | delivered |         |
| AC-6 | delivered |         |
| AC-7 | delivered |         |
| AC-8 | delivered |         |

## Added

- `server/types/database.ts` types for the `spent_nonces` table and the `spend_nonce` function, which the typed `rpc` call needs → `unlisted-supporting-change`
- `docs/SUPABASE_SETUP.md` also enables row-level security on the table, grants the function to the service role only, adds an upgrade note for existing projects and lists the table in the RLS and verify steps → `unlisted-supporting-change`
- a `server/AGENTS.md` rule to spend the nonce before `startSession`, a reworded repos row there, a `test/AGENTS.md` note on the `spend_nonce` stand-in and an `env.example` line saying sign-in needs Supabase → `unlisted-supporting-change`
- the route test's sign-in helper split into `signedBody`, `signedPair` and `verify`, so a case can verify one pair twice → `unlisted-supporting-change`
- the nonce is spent only once the signature holds, an order no criterion names or tests, since the contract leaves whether a refused sign-in spends its nonce out of scope → `contract-misses-edge-case`

## Corrections

## Self-caught

- the 502 test covered Supabase answering an error but not an unreachable Supabase, which AC-5 also names → `test-asserts-too-little`
- the Supabase adapter's comment said `spend_nonce` records and reports in one statement, while it runs three → `inaccurate-comment`
- `server/AGENTS.md`'s repos row read as if every repo has an in-memory adapter, which the spent-nonce repo does not → `stale-guidance`
- `env.example` and the route test's setup comment still named Supabase as used only for Snapshots and the wallets read → `inaccurate-comment`

## Friction

- `pnpm` is not on the shell's path, so every command ran with another local Node install's `pnpm` → `undocumented-tooling-quirk`
- `pnpm build` fails in a folder whose path has a space (TS5083), and a `.nuxtrc` line could not turn the type check off, so the live check built a copy with it off in `nuxt.config.ts` → `undocumented-tooling-quirk`
- the booted server cannot share a stand-in with the test process, so the 502 cases seal their own nonce cookie with a nonce the stand-in recognises → `booted-route-test-setup`
- PGlite gives `service_role` no `BYPASSRLS` until the role is created with it, as Supabase does, so the SQL check failed once on row-level security → `undocumented-tooling-quirk`
