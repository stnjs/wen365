---
slug: structural-test-query
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test finds elements by DOM structure (`li > button`, `nth-child`) instead of by role, label, text or a stable attribute.

**Bad:** `wrapper.findAll("li > button")`

**Good:** `wrapper.findAll("button[aria-expanded]")`
