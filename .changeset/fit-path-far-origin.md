---
'@weasel-js/geom': patch
---

`fitPathToRect` lands a path measured from a far origin exactly on the target rect, rather than losing the translation to rounding in world space.

<!-- entry: fix -->
