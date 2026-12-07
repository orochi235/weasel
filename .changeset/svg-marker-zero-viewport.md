---
'@weasel-js/svg': patch
---

`parseSvg` drops a marker whose `markerWidth` or `markerHeight` is 0, which SVG draws nothing for.

<!-- entry: fix visual -->
