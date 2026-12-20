---
slug: cast-to-inspect-error
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A caller casts a query or fetch error to read its status instead of the composable exposing what the caller needs.

**Bad:** `(error.value as FetchError)?.statusCode === 401` in a page

**Good:** `useLots()` returns `isUnauthorized`
