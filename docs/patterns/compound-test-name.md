---
slug: compound-test-name
target: lint # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test name joins two behaviours with "and"; each behaviour gets its own test (`test/AGENTS.md`).

**Bad:** `it("sorts rows and expands the first")`

**Good:** `it("sorts rows by the next Long-term date")` and `it("expands a row into its Lots")`

**Lint candidate:** `vitest/valid-title` with `mustNotMatch` on `and` in `it`/`test` titles.
