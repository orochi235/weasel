---
"@weasel-js/paint": patch
---

`decomposePatternTransform` reads a matrix whose first column is zero as a rotation of its second column, so composing the parts back gives the same matrix.

<!-- entry: fix -->
