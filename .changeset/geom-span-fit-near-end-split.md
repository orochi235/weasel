---
'@weasel-js/geom': patch
---

`fitCubicThroughDeletion` gives back the original cubic when the removed anchor came from a split near either end, by also trying the split its handles imply, where its search stopped at 0.02 and 0.98 and shifted the controls.

<!-- entry: fix -->
