---
slug: speculative-parameter
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A function takes a parameter or option no caller passes, added for a need the contract does not have.

**Bad:** `viewTokens(tokens, now, timeZone?)` where every caller omits `timeZone`.

**Good:** `viewTokens(tokens, now)`, with the parameter added when a caller needs it.
