---
'@weasel-js/paint': patch
---

`withAlpha01` and `mergeAlphaFromPrev` pass a malformed eight-digit `#` value through unchanged, rather than turning it into a valid color.

<!-- entry: fix -->
