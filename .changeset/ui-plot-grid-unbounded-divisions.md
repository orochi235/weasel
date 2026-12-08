---
'@weasel-js/ui': patch
---

`Plot2D` draws at most one grid line per pixel on each axis, so a `grid.divisions` of `Infinity`, as a spacing of zero computes, no longer locks up rendering.

<!-- entry: fix -->
