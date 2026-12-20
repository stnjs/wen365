---
slug: per-item-rounding
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Each part is converted or rounded on its own, so the parts no longer add up to the converted total.

**Bad:** rescaling each Lot from 18 to 6 decimals with truncation, so the lost fractions turn into a remainder dated on arrival

**Good:** convert the running total and give each part the difference between consecutive totals
