---
'@weasel-js/theme': patch
---

`colorAt` and `colorCssAt` throw on an index that is `NaN` or infinite, rather than answering `undefined` or a custom property named `undefined`.

<!-- entry: fix -->
