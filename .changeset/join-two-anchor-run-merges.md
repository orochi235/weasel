---
'@weasel-js/geom': patch
---

Closing a two-anchor run whose ends coincide with `joinSubpathEnds` merges them into one anchor, as it does for a longer run.

<!-- entry: fix -->
