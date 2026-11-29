---
'@weasel-js/renderer': patch
---

`readPixels` decodes its rows with the rect it was called with, even when the caller changes that rect object before the read settles.

<!-- entry: fix -->
