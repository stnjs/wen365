---
slug: needless-indirection
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Code takes a detour that does nothing, such as throwing an error only to catch it a line later, or a wrapper that only forwards its argument.

**Bad:** `try { throw notFound("API route"); } catch (err) { toHttp(err, event); }`

**Good:** `toHttp(notFound("API route"), event)`
