---
'@weasel-js/theme': patch
---

`generateTokens` returns a set with no default theme, two defaults, a missing parent or an `extends` cycle as `problems` rather than throwing

`gen:tokens` now prints these alongside every other problem in the set instead of a stack trace.

<!-- entry: fix -->
