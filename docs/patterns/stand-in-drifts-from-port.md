---
slug: stand-in-drifts-from-port
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test stand-in keeps fewer or other promises than the port it stands in for, so tests through it can pass on behaviour the real adapter never shows.

**Bad:** an in-memory source that reports a Network as truncated but still returns its transfers, when the port promises to leave them out

**Good:** make the stand-in keep every promise in the port's doc comment, and change both together
