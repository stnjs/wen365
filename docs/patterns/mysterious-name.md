---
slug: mysterious-name
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A function or variable name does not say what it decides or holds.

**Bad:** `qualifies(send, arrival)`, `rank(transfer)`

**Good:** `isCarryOf(send, arrival)`, `sameInstantOrder(transfer)`
