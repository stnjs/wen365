---
slug: underspecified-criterion
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A criterion leaves a choice open (how many, which ones, what threshold), so the build picks a value the contract never names.

**Bad:** "the top coins by market value" built as the top 250 with contracts on two Networks

**Good:** state the number or rule in the criterion
