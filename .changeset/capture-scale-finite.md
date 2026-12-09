---
'@weasel-js/labkit': patch
---

An annotation capture throws a `RangeError` on a `scale` that is not positive and finite, rather than returning a `NaN` or infinite size.

<!-- entry: fix -->
