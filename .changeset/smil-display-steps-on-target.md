---
'@weasel-js/svg': patch
---

`parseSvg` reads a SMIL animation of `display` as 1 where the element shows and 0 at `none`, so `svgClipBinder` plays it on the element's display target rather than throwing between keys.

<!-- entry: fix -->
