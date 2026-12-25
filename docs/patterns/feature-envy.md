---
slug: feature-envy
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A function reads another module's data shape more than its own, so a change to that shape breaks a place far from it; the function belongs beside the data.

**Bad:** a component reads `error.response.headers.get("Retry-After")` from the query's error.

**Good:** the query module exports `lotsRetryAfterSeconds(error)` beside `lotsErrorStatus(error)`.
