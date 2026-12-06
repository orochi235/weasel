---
'@weasel-js/replay': patch
---

A recording leaves out the session's `recordKey` whenever its binding would match the key, so a `recordKey` of `'f9'` no longer records the F9 press that stops it.

<!-- entry: fix -->
