---
'@weasel-js/simulation': patch
---

`setForces` initializes each new force before any runs, a force pushed into the original array included, and keeps the old ones if one throws.

<!-- entry: fix -->
