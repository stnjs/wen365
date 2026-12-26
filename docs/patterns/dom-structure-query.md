---
slug: dom-structure-query
target: lint # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test finds an element by tag or nesting, which `test/AGENTS.md` rules out, so a markup change breaks it without any behaviour changing.

**Bad:** `row.find("span").text()`

**Good:** `row.find("[data-testid='token-name']").text()`
