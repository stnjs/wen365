---
slug: avoided-alias-in-names
target: lint # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A type, file or function name uses a term `CONTEXT.md` lists under _Avoid_ instead of its canonical name.

**Bad:** `HoldingsDto`, `holdings.service.ts`, `useHoldings` for data about Lots

**Good:** `LotsDto`, `lots.service.ts`, `useLots`

**Lint candidate:** `id-denylist` or `id-match` fed from the _Avoid_ lists in `CONTEXT.md`.
