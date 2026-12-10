---
'@weasel-js/renderer': patch
---

`renderIds` frees the text-layer buffers earlier id frames built and no longer draw, so a renderer asked only for ids no longer holds every text array it was given.

<!-- entry: fix -->
