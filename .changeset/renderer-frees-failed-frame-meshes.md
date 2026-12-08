---
'@weasel-js/renderer': patch
---

A frame that throws no longer leaks the temporary meshes it uploaded; the next frame frees them.

<!-- entry: fix -->
