---
'@weasel-js/renderer': patch
---

A `chunks` tile pattern draws every chunk wide enough to cover the tile, not only the first. With a translucent color, each one stacks over the last, as it would at any smaller size, instead of the tile showing a single layer.

<!-- entry: fix -->
