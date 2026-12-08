---
'@weasel-js/renderer': patch
---

`patchBounds` throws a `RangeError` when `steps` is not a positive whole number, rather than returning an infinite box or never returning.

<!-- entry: fix -->
