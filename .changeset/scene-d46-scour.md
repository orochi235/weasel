---
'@weasel-js/core': patch
---

Setting a nonzero scroll offset on a child-derived group throws a `RangeError`. An existing offset is hidden while its node has no frame.

<!-- entry: fix behavior -->
