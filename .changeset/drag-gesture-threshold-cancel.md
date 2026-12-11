---
'@weasel-js/core': patch
---

A drag canceled from its `thresholdReached` stays closed: it no longer reports itself active or calls `onActivate`.

<!-- entry: fix -->
