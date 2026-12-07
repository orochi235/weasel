---
'@weasel-js/quantity': patch
---

`edgeReach` and `scaleEdges` take a band past the end of a short lock list as unlocked, so the range still resizes.

<!-- entry: fix -->
