---
"@weasel-js/geom": patch
---

MultiPolygon holes stay open when converted to a path, even when they share their shell’s winding.

<!-- entry: rank=10 fix -->
