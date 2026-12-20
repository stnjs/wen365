---
slug: booted-route-test-setup
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A route test through the booted Nitro server needs setup the docs do not name (a session password, a signed-in Session, in-memory providers).

**Bad:** a booted 401 test answering 500 "Empty password"

**Good:** set `NUXT_SESSION_PASSWORD` in the test env and document which cases can run booted
