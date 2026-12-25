---
slug: split-in-two-passes
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A list is split into two results by walking it once per result with the same test, so the test is written twice and the walks can drift apart.

**Bad:** `taken.filter((_, i) => !fromCarry[i])` beside `taken.reduce((sum, lot, i) => (fromCarry[i] ? sum + lot.amount : sum), 0n)`

**Good:** one loop that sends each item to the one result it belongs to
