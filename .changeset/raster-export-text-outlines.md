---
'@weasel-js/core': patch
---

`renderSceneToPixels` and raster sessions draw text from registered font outlines at every size, not only from 48 px.

<!-- entry: fix visual -->
