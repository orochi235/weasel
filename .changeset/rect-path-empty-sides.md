---
"@weasel-js/geom": patch
---

A `RectPath` with no width or no height has no zero-length segments, so it reports no crossings with itself at a point.

<!-- entry: rank=-5 fix -->
