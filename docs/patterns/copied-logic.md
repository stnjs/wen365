---
slug: copied-logic
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

The same logic is written in several places (a key format, a label switch, a query-and-view block, a test helper), so the copies can drift apart.

**Bad:** `` `${t.network}:${t.tokenAddress ?? "native"}` `` written in three files.

**Good:** one `tokenKey(token)` that every caller uses.
