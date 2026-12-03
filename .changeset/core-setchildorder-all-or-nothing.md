---
'@weasel-js/core': patch
---

A `setChildOrder` op over several parents writes all of them or none: when the adapter refuses one parent's order, the parents already reordered are put back before the error propagates.

<!-- entry: fix -->
