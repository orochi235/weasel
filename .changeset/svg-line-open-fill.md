---
'@weasel-js/svg': patch
---

An imported `<line>` carries `openFill: 'close'` like an imported open `<path>` or `<polyline>`, so a line reads back the same after a round trip through SVG export.

<!-- entry: fix -->
