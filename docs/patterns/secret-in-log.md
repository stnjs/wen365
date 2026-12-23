---
slug: secret-in-log
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A credential reaches the server log inside text that is logged whole, such as an upstream error's message.

**Bad:** logging a failed fetch's error message as it is, when the provider's API key sits in the request URL's path

**Good:** cut every URL in a logged message down to its scheme and host before it is logged
