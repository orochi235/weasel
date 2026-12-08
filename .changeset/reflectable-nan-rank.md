---
'@weasel-js/registry': patch
---

A reflectable's `push` throws a `RangeError` for a `NaN` rank, rather than leaving a lower rank live over a higher one.

<!-- entry: fix behavior -->
