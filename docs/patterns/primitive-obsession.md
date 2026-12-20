---
slug: primitive-obsession
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A bare number, string or boolean stands in for a domain concept that deserves a named type.

**Bad:** `group: 0 | 1 | 2` for a row's sort bucket

**Good:** `type RowGroup = "upcoming" | "long-term" | "undated"`
