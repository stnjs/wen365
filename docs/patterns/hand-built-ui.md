---
slug: hand-built-ui
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A list, table or control is built by hand from plain elements where a Nuxt UI component already does the job (`app/AGENTS.md`: Nuxt UI first).

**Bad:** a `<ul>` of `<button>` rows toggling their own `<table>`

**Good:** `UAccordion` with a `UTable` in each item
