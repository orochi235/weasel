---
'@weasel-js/renderer': patch
---

Ending the last `holdImageBitmaps` hold frees the textures drawn during it, even while an unrelated image is still loading.

<!-- entry: fix -->
