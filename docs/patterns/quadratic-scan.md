---
slug: quadratic-scan
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A loop over a growing history rescans earlier items or re-parses values on every step, so cost grows with the square of the input.

**Bad:** matching each send against every earlier arrival with `Date.parse` per pair

**Good:** parse once, walk a forward-only index bounded by the window
