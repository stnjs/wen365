---
slug: contract-misses-edge-case
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

The build decides an input case the criteria never name (a self-transfer, a malformed upstream answer, a missing field, a tie), so the behaviour ships without being agreed.

**Bad:** silently skipping a transfer with no amount when no criterion says what happens to it

**Good:** list the edge cases and their outcomes in the criterion, or amend it when the build finds a new one
