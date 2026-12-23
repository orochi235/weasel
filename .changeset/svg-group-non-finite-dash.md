---
'@weasel-js/svg': patch
---

A group stroke whose dash holds `NaN` or `Infinity` keeps that dash through `serializeSvg` and `parseSvg`.

<!-- entry: fix data -->
