---
'@weasel-js/svg': patch
---

`parseSvg` keeps a shape's own paint where it differs from its group's: a scaled or non-scaling stroke, or a moved user-space gradient.

<!-- entry: fix visual -->
