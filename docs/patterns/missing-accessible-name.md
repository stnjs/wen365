---
slug: missing-accessible-name
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A control, progress bar or chart segment ships without an accessible name, often because a component library reads the name from a key the code does not set, so a screen reader announces only its role or value.

**Bad:** a `UProgressGroup` item with `name: "Long-term now"`, which the group never reads.

**Good:** the item's `label: "Long-term now"`, which the group gives each segment as its `aria-label`.
