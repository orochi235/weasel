---
'@weasel-js/core': patch
---

A `delete` op whose node an earlier op in the batch already removed does nothing, instead of throwing.

<!-- entry: fix -->
