---
'@weasel-js/svg': patch
---

SVG import paints a linear gradient of zero length, or a radial one of zero radius, in its last stop's color, as SVG does.

<!-- entry: fix visual -->
