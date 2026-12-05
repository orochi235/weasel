---
'@weasel-js/geom': patch
---

`fitCubicWithTangents`, and so `schneiderFit`, `simplifyPath`, `resamplePath`, and corner fitting, holds a handle whose best length falls below its floor at that floor and solves the other handle again given it, where both handles fell back to a third of the chord and the fit missed samples the other handle alone could reach.

<!-- entry: fix -->
