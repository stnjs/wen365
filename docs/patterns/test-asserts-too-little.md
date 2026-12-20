---
slug: test-asserts-too-little
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test named after a behaviour does not assert the value that shows it.

**Bad:** a threshold tested on the shortfall side only, so a wrong surplus rule still passes

**Good:** hand-typed expected values on each side of the threshold, call counts and flags
