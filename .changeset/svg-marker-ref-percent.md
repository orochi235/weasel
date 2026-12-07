---
'@weasel-js/svg': patch
---

`parseSvg` places a marker's percentage `refX` or `refY` across its viewBox, rather than reading the number as a coordinate.

<!-- entry: fix visual -->
