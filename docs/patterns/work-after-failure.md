---
slug: work-after-failure
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A batch keeps starting work after one item has already failed the whole batch.

**Bad:** a concurrency pool whose workers keep pulling upstream requests after one rejected, spending quota on a result that is already lost

**Good:** stop handing out tasks once one fails, and let the tasks in flight finish
