---
'@weasel-js/svg': minor
---

A dash animated by CSS or SMIL is measured by the shape's `pathLength`, as its static dash is.

Each shape taking a group's animated dash uses its own `pathLength`, and one of 0 stays solid. `parseSvg` reports the factor as `dashScale` beside `scale` in a node's `animatedFrom`, for a binder of your own to apply.

<!-- entry: fix api visual -->
