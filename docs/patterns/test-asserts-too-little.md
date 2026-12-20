---
slug: test-asserts-too-little
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test named after a behaviour does not assert the value that shows it.

**Bad:** a demo-data test that checks a list is non-empty but never a date

**Good:** hand-typed expected dates, call counts and flags
