---
slug: read-before-limit
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Code reads outside data itself before a library's own size or time limit applies to it.

**Bad:** `await response.clone().json()` in viem's `onFetchResponse`, which runs before viem's 10 MB limit

**Good:** let the library read the data, and look at its result or the error it throws
