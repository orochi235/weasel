---
'@weasel-js/renderer': patch
---

A renderer used only to bake tiles frees the GPU textures of image sources that were garbage-collected, rather than holding them until its next `render`.

<!-- entry: fix -->
