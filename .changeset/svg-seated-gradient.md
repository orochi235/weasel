---
'@weasel-js/svg': patch
---

SVG export keeps a box-relative stroke gradient on the whole line when arrowheads cut the line back, as the canvas draws it.

<!-- entry: fix visual -->
