---
'@weasel-js/labkit': patch
---

An annotation capture throws a `RangeError` on a `scale` that is not a positive finite number, rather than returning an image whose size is `NaN` or `Infinity`.

<!-- entry: fix -->
