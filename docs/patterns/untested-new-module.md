---
slug: untested-new-module
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A new module ships with no test of its own, often with logic duplicated where a test would have caught it.

**Bad:** a new mapper with two functions that each handle the undated case

**Good:** one mapper function and a unit test of its cases
