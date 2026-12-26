---
slug: unchecked-line-break
target: prose # lint | prose — decides the promotion threshold
status: watching # watching | promoted | rejected
promoted-to:
rejected-reason:
---

A value written into one-item-per-line input, such as git's `--batch` modes, is not checked for line breaks, so one value is read as two.

**Bad:** writing `${ref}^{commit}\n` for each candidate ref to `git cat-file --batch-check`, so `--base "main\nnope"` passes on `main`

**Good:** treat a value holding `\n` or `\r` as invalid before writing it, or pass each value as its own argument
