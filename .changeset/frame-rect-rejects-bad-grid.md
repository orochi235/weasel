---
'@weasel-js/renderer': patch
---

`frameRect` throws a `RangeError` for a sheet with no whole, positive `columns` and for a negative or fractional index.

<!-- entry: behavior -->
