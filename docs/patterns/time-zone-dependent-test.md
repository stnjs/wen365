---
slug: time-zone-dependent-test
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test builds instants in UTC but reads them through code that uses the local calendar day, so it passes only in some time zones.

**Bad:** `new Date("2025-06-01T12:00:00Z")` in a fixture for a card that counts local days, which fails under UTC+13

**Good:** build fixture instants from local times, such as `new Date("2025-06-01T12:00:00")`, and run the file once under a far-east and a far-west zone
