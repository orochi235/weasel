---
'@weasel-js/svg': patch
---

SVG export draws a marker head with its own paint on an outlined stroke as the canvas does: its holes, its gradient's direction and box, and its outline over its fill. A stroke of zero width draws no heads.

<!-- entry: fix visual -->
