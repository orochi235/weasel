---
'@weasel-js/editing': patch
---

The first shape drawn under active paints takes the fill and stroke their swatches show: `createActivePaints` writes its initial paints into the shared tool options that hold none.

<!-- entry: fix behavior -->
