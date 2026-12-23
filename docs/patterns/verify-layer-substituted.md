---
slug: verify-layer-substituted
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A criterion's Verify line names a test layer, and the tests run at a cheaper one without saying so.

**Bad:** route tests asked "through the Nitro pipeline" that only call the handler

**Good:** run every case at the layer the Verify line names, or ask the human for an amendment before marking the criterion met
