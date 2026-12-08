---
'@weasel-js/renderer': patch
---

Releasing the last `holdImageBitmaps` hold frees the textures of each bitmap it closes, including any a draw during the hold uploaded again.

<!-- entry: fix -->
