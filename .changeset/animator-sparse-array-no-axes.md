---
'@weasel-js/animator': patch
---

`axesOf` returns null for a sparse array such as `[1, , 2]`, so a target or spring over one is refused rather than moving `NaN` on the hole's axis.

<!-- entry: rank=-5 fix -->
