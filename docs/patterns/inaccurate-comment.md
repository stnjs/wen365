---
slug: inaccurate-comment
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A comment claims something the code does not do.

**Bad:** "two calls in flight stay under the plan's rate limit" when two workers bound concurrency, not rate

**Good:** "two calls in flight limit bursts; the retry absorbs a 429"
