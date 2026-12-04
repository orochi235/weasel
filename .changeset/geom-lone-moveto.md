---
'@weasel-js/geom': patch
---

A lone moveTo point no longer counts in a path's lasso hit tests, matching its stroke tests, so a stray `M` neither hits nor stops a lasso containing the path.

<!-- entry: rank=-5 fix -->
