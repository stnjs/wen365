---
slug: clock-read-once
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A view reads the current time once, so text that depends on the date goes stale while the page stays open.

**Bad:** a computed that builds countdowns from `new Date()` and depends only on props, so an open dashboard keeps yesterday's day count

**Good:** derive the date from a reactive clock such as `useNow`, keyed to the unit the text shows, such as the local day
