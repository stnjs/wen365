---
slug: unchecked-contrast
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A colour that carries meaning, such as a focus outline, an icon or muted text, ships without its contrast being measured against the background, so it falls below WCAG's 3:1 (graphics) or 4.5:1 (text).

**Bad:** copying Nuxt UI's `outline-primary/25` as a link's only focus indicator, which measures about 1.6:1 on the dark card and 1.35:1 on white

**Good:** measure the rendered colours in both colour modes before shipping, as with `outline-primary` at 7.1:1 and 4.8:1
