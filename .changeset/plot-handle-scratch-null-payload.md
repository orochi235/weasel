---
'@weasel-js/plot': patch
---

`plotHandleScratchOf` returns `null` for a hit whose payload is `null` or not an object, rather than throwing.

<!-- entry: fix -->
