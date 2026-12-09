---
'@weasel-js/core': patch
---

`stableStringify` writes an array's hole as it writes an `undefined` element, so a sparse array no longer reads the same as one holding `null`.

<!-- entry: fix -->
