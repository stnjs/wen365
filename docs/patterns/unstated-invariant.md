---
slug: unstated-invariant
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Code relies on how another function behaves (object identity, order, mutation in place) and neither place says so, so a change there breaks it silently.

**Bad:** a `Set` of Lots that still finds the rest of a split Lot only because `takeOldest` shrinks it in place, with no comment

**Good:** a comment beside the reliance naming the behaviour it needs, or a test that fails when that behaviour changes
