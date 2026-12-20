---
slug: tie-order-ignores-dependencies
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Events at one instant are put in an order that ignores which of them depend on each other.

**Bad:** running every arrival at an instant before any send, so a carried arrival lands before the send that carries it and a later send spends the wrong Lot

**Good:** order same-instant events by their dependencies first, then by the tie rule, and state the rule beside the code
