---
'@weasel-js/core': patch
---

`stableStringify` writes an `undefined`, a function, or a symbol in an array as `{"$type":"undefined"}`, so it no longer matches an array holding `null` there.

<!-- entry: fix -->
