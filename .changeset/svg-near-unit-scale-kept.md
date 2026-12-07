---
'@weasel-js/svg': patch
---

SVG import keeps a scale near 1 on a wide shape, such as `scale(1.00004)` on a 100,000-unit rect, rather than reading it as a rotation and dropping it.

<!-- entry: fix -->
