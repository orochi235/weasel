---
'@weasel-js/dither': patch
---

`createProtectTexture` uploads a 1×1 placeholder for a mask with no dots, however long its other side, rather than a bitmap that can pass the device's image-size limit.

<!-- entry: fix -->
