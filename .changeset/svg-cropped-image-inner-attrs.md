---
'@weasel-js/svg': patch
---

SVG import reads a cropped-image group as an ordinary group when its inner viewport or image is hidden, faded, clipped, or moved, so that content draws as SVG draws it.

<!-- entry: fix visual -->
