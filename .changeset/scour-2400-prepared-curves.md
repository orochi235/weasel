---
"@weasel-js/geom": major
---

Curvature combs follow the outgoing curve at corners and reuse one Spiro solve per prepared source.

Custom `CurveRepresentation` implementations must provide `prepare(anchors)`, which snapshots the anchors and returns a source with `pointAt`, `tangentAt`, and `curvatureAt`.

<!-- entry: rank=0 breaking fix -->
