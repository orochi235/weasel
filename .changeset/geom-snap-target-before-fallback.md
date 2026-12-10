---
'@weasel-js/geom': patch
---

`resolveSnap` finds a target's combination with a fallback whatever order the candidates come in, so a grid point listed first no longer hides the target that would have shared the snap.

<!-- entry: fix -->
