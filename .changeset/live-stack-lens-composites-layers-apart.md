---
'@weasel-js/labkit': patch
---

A Live lens over a `<CanvasStack>` draws each layer on its own surface, so a layer erasing with `destination-out` no longer erases the layers beneath it in the lens.

<!-- entry: fix -->
