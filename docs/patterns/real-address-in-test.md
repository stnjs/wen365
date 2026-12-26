---
slug: real-address-in-test
target: lint # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A test fixture uses a real contract or Wallet Address where `test/AGENTS.md` asks for a synthetic one.

**Bad:** `tokenAddress: "0x514910771af9ca656af840dff83e8264ecf986ca"`

**Good:** `tokenAddress: "0x0000000000000000000000000000000000000002"`
