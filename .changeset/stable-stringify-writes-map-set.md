---
'@weasel-js/core': patch
---

`stableStringify` writes a `Map` or `Set` by its contents, as `{"$type":"Map","size":1,"entries":[["a",1]]}`, so two with different contents no longer give one string.

<!-- entry: fix -->
