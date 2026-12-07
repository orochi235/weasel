---
'@weasel-js/labkit': patch
---

A `<CanvasStack>` under an ancestor that scales only its height keeps its layout height and draws sharp at the scale, instead of sizing its canvases to the scaled height.

<!-- entry: fix visual -->
