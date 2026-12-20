---
slug: undocumented-tooling-quirk
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A Nuxt, Nitro, Node or dev-setup quirk cost several attempts because no doc mentions it.

**Bad:** typed `$fetch` hitting TS2321 on template-literal URLs; auto-imports silently dropping a duplicate name; `pnpm dev` stopping without Supabase variables

**Good:** a short known-quirks list in the nearest `AGENTS.md`
