---
'@weasel-js/core': patch
---

Renaming a layer, or adding or removing an empty one, no longer makes `changesSince` answer `'unknown'` and send every index back over the whole scene.

<!-- entry: perf -->
