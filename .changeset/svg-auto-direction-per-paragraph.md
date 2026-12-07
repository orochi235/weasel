---
'@weasel-js/svg': patch
---

SVG export without a text layout anchors each paragraph of auto-direction text at the edge its own direction gives it, so a right-to-left paragraph after a left-to-right one lands on the right as on the canvas.

<!-- entry: fix -->
