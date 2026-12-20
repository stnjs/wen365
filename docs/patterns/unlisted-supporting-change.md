---
slug: unlisted-supporting-change
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A supporting change the build needs (a config field, a doc or vocabulary line, a test factory, a log line, a concurrency limit) is in no criterion, so it ships as added. Criteria describe observable behaviour only, so such changes are expected; the habit to watch is one that grows into behaviour a person notices.

**Bad:** a contract for a new port that never mentions the ADR line, the lint message or the factory it forces

**Good:** keep supporting changes to what a criterion needs and name them in the PR description; anything a person would notice goes into a criterion or an amendment
