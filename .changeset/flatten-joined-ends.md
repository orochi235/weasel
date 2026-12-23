---
"@weasel-js/geom": minor
---

`flattenCubicWithArcLen` and `flattenQuadraticWithArcLen` take `startOpen` and `endOpen`, false where a curve joins another segment, so a wide stroke's edge is not split finer there.

<!-- entry: rank=0 new api -->
