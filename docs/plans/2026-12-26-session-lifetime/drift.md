---
pr: 56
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

## Added

- `runtimeConfig.session.password: ""`, nuxt-auth-utils' own default, which its type requires once `session` is set → `unlisted-supporting-change`
- a `server/AGENTS.md` rule to sign in through `startSession`, and a `test/AGENTS.md` note on sealing Session lifetime cases → `unlisted-supporting-change`
- the lifetime also applies to a signed-out visitor's cookie, which now carries an expiry and is refused after seven days → `unlisted-supporting-change`
- `startSession` gives the Session a new id and refuses to run without `runtimeConfig.session.name` → `unlisted-supporting-change`

## Corrections

## Self-caught

- the sign-in helper was first named `startUserSession`, a name `CONTEXT.md` avoids for a Session → `avoided-alias-in-names`
- `test/AGENTS.md`'s list of booted routes missed `/api/auth/session` and the Session lifetime cases → `stale-guidance`
- the new Session began empty, so sign-in also dropped the spent nonce, which the contract keeps out of scope → `unrequested-scope`
- the sign-in test bounded the cookie's `Expires` only from below, so a longer lifetime passed → `test-asserts-too-little`

## Friction

- h3 counts a Session's age from its cookie's first sealing and re-reads the request's cookie after a clear, so a lifetime needed a new Session at sign-in → `undocumented-tooling-quirk`
- Nitro applies a `NUXT_*` variable only to a key `nuxt.config.ts` already names, so `NUXT_SESSION_MAX_AGE` did nothing before this change → `undocumented-tooling-quirk`
- `pnpm build` fails in a folder whose path has a space (TS5083), so the live check built a copy with the type check off → `undocumented-tooling-quirk`
- the shell's default Node was 14 and `pnpm` was missing → `undocumented-tooling-quirk`
