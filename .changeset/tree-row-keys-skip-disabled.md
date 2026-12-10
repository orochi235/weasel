---
'@weasel-js/ui': patch
---

A `Tree` no longer calls `onRowKeyDown` for a key on a disabled row or in a disabled tree, so a command bound there does not run on it.

<!-- entry: fix behavior -->
