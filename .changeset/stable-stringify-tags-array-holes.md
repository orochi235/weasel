---
'@weasel-js/core': patch
---

`stableStringify` writes `undefined`, a function, or a symbol in an array as `{"$type":"undefined"}`, apart from `null`.

<!-- entry: fix -->
