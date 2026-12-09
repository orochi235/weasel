---
'@weasel-js/ui': patch
---

A badge effect given a `lightFrom` that is not a corner throws its `RangeError` for any value, a bigint or a cyclic object included.

<!-- entry: fix -->
