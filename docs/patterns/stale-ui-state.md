---
slug: stale-ui-state
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

UI state stops following the data it shows: a prop copied once on mount, or state keyed by list position, so a change or a reorder shows the old value or the wrong item.

**Bad:** `onMounted(() => (shown.value = props.percent))`, or expanded rows keyed by row index.

**Good:** `:model-value="filled ? percent : 0"`, and rows keyed by a stable id through `getRowId`.
