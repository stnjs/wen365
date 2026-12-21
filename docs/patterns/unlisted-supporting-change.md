---
slug: unlisted-supporting-change
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A supporting change the build needs (a config field, a doc or vocabulary line, a test factory, a log line, a concurrency limit) is in no criterion, so it ships as added. Criteria describe observable behaviour only, so such changes are expected; the habit to watch is one that grows into behaviour a person notices.

**Bad:** a supporting concurrency limit that also makes every page load wait longer, shipped with no criterion or amendment naming the slower load

**Good:** keep supporting changes to what a criterion needs and name them in the PR description; anything a person would notice goes into a criterion or an amendment
