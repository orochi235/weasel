---
'@weasel-js/svg': patch
---

`parseSvg` reads a SMIL `display` animation as 1 or 0, so `svgClipBinder` plays it rather than throwing between keys.

<!-- entry: fix -->
