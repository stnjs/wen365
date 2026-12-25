---
slug: async-race-unhandled
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Code reacts to one async event (a sign-in, a route change) by checking the result of another async step that may not have settled yet, so only one of the two orderings works.

**Bad:** on sign-in, refetch only if the Lots read has already failed; a read still under way fails afterwards and is left as it is.

**Good:** a read under way at sign-in is checked once more when it settles.
