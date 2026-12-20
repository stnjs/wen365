---
slug: unchecked-tie-order
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Events at one instant are put in an order chosen without checking which of them depend on each other, or which way the project wants the unavoidable error to lean.

**Bad:** running every arrival at an instant before any send, so a carried arrival lands before the send that carries it; or running a bridge's send before another send in its block, so the bridge carries the oldest date

**Good:** order same-instant events by their dependencies first, then so any error leans the way the project's rules ask, and state the rule beside the code
