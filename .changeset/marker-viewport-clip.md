---
"@weasel-js/svg": patch
---

A marker read from an SVG is clipped to its `markerWidth` by `markerHeight` viewport unless its `overflow` is `visible` or `auto`. An outlined shape that reaches past it is drawn whole, with a warning.

<!-- entry: fix visual data -->
