---
'@weasel-js/geom': patch
---

`transformPath` maps a rotated or sheared rect's corners in doubles before writing them as a polygon, where it rounded them to float32 first and lost what the map could have kept, and a promoted rect honors `autoOrigin: false` as a polygon does.

<!-- entry: fix -->
