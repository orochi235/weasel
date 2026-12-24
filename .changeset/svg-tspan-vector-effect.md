---
'@weasel-js/svg': patch
---

A `<tspan>` in a `non-scaling-stroke` SVG text scales its stroke unless it sets `vector-effect` itself, as browsers draw it.

<!-- entry: fix visual -->
