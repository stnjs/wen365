---
slug: component-test-blind-spot
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Component tests in happy-dom with stubbed Nuxt UI cannot see layout, real component output or rendered text spacing, so faults only show in screenshots.

**Bad:** a phone layout with truncated symbols that every component test passed

**Good:** take screenshots at each width the criteria name before calling the UI done
