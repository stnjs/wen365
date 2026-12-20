---
slug: untested-new-module
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A new module's logic ships with no test reaching it at any seam, often duplicated where a test would have caught it.

**Bad:** a new mapper with two functions that each handle the undated case

**Good:** one mapper function, tested at the cheapest seam that sees its cases; coverage at a higher seam counts
