---
'@weasel-js/svg': patch
---

`parseSvg` keeps declared metadata only to 512 levels deep and warns about what is deeper, as it does for drawn elements, rather than throwing on a stack overflow.

<!-- entry: fix -->
