---
'@weasel-js/paint-kinds': patch
---

A gradient whose lowest offset above 0 holds several stops reports the first of them as its color, the one it paints at its start, so its fallback swatch and SVG fallback color match the gradient.

<!-- entry: fix -->
