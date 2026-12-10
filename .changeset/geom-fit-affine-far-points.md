---
"@weasel-js/geom": patch
---

`fitAffine` fits distinct points far from the origin, such as two points one unit apart at x = 1e13, rather than answering null.

<!-- entry: fix -->
