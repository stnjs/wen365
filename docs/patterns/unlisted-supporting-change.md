---
slug: unlisted-supporting-change
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A supporting change the build needs (a config field, a doc or vocabulary line, a test factory, a log line, a concurrency limit) is in no criterion, so it ships as added.

**Bad:** a contract for a new port that never mentions the ADR line, the lint message or the factory it forces

**Good:** name the expected supporting changes in the contract, or in one criterion for docs and tooling
