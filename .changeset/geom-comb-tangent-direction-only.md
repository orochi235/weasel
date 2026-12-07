---
'@weasel-js/geom': patch
---

A curvature comb reads only the direction of a `CurvatureSource`'s tangent, so a short tangent no longer flattens its teeth, and a tooth at a cusp inside a curve stands nothing rather than the curvature beside it.

<!-- entry: fix visual -->
