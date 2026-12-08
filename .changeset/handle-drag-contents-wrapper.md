---
'@weasel-js/routing': patch
---

`useHandleDrag` no longer shifts a still handle's coordinates when a panel scrolls between it and its real containing block past a positioned `display: contents` wrapper.

<!-- entry: fix -->
