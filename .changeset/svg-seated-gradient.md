---
'@weasel-js/svg': patch
---

SVG export keeps a box-relative stroke gradient where the canvas draws it on a line whose arrowheads cut it back, rather than squeezing it onto the shortened line.

<!-- entry: fix visual -->
