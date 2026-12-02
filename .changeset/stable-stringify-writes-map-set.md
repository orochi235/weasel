---
'@weasel-js/core': patch
---

`stableStringify` writes a `Map` or `Set` by its contents, so two with different contents no longer give one string.

<!-- entry: fix -->
