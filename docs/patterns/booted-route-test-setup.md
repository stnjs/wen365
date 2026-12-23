---
slug: booted-route-test-setup
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A route test through the booted Nitro server needs setup the docs do not name (a session password, a signed-in Session, in-memory providers).

**Bad:** a booted 401 test answering 500 "Empty password"

**Good:** set `NUXT_SESSION_PASSWORD` in the test env, sign in for real with a throwaway key, and answer the Data provider at the server's `fetch` from a test-only Nitro plugin (`test/AGENTS.md` Tier 3)
