---
'@weasel-js/svg': patch
---

`parseSvg` reads an image pattern's tile and picture sizes as SVG lengths, so a tile written in `in`, `mm`, or `px` imports at its true size.

<!-- entry: fix -->
