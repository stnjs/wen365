---
slug: script-setup-order
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A `<script setup>` block breaks the order `app/AGENTS.md` sets (imports, props, refs, computed, methods, configuration, lifecycle).

**Bad:** a configuration constant declared between two computeds.

**Good:** the constant after the methods, before lifecycle hooks.
