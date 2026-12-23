---
slug: reads-from-different-moments
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

Two upstream reads are combined as if they showed one moment, though the data can change between them, so a change landing in between makes the result wrong in a direction the design rules out.

**Bad:** reading a balance, then a transfer history up to the latest block, and treating any difference between them as gas, so a send landing between the reads hides the gas

**Good:** pin both reads to one block where the provider allows it; otherwise read again when the newer read shows a change recent enough to fall between them, and combine the reads so a change can only push the result in the direction the design accepts
