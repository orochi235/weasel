---
'@weasel-js/svg': patch
---

A media feature test in an SVG style sheet reads its names, units, and numbers as CSS does: escapes are decoded, and `300.px` or `(color: 8.0)` does not match.

<!-- entry: fix -->
