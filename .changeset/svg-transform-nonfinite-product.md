---
'@weasel-js/svg': patch
---

SVG import ignores a `transform` list whose functions compose into a matrix that is not finite, with a warning, rather than placing geometry at infinity.

<!-- entry: fix -->
