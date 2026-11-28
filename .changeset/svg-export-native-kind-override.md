---
'@weasel-js/paint-kinds': patch
'@weasel-js/svg': patch
---

SVG export writes an override of a built-in paint kind that has its own `toSvg` through that def and fallback color, as the renderer draws it.

<!-- entry: fix data -->
