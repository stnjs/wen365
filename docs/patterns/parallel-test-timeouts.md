---
slug: parallel-test-timeouts
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Tests time out under parallel load on a busy machine while passing on their own.

**Bad:** agent-workflow script tests hitting the 5 s timeout in a parallel run

**Good:** fix the root cause, such as a Node process and a temporary repository spawned per case, or run those files without file parallelism; never raise the timeout (`test/AGENTS.md` §8)
