---
'@weasel-js/renderer': patch
---

On WebGL, a draw after a texture upload that threw samples the textures it was given, not the one the upload left bound.

<!-- entry: fix visual -->
