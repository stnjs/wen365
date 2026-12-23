---
slug: stale-guidance
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A guidance or docs file still describes how things worked before the change.

**Bad:** `test/AGENTS.md` saying every route test boots Nitro after handler tests were added

**Good:** update every line the change makes untrue in the same PR
