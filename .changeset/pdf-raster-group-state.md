---
"@weasel-js/pdf": patch
---

What a PDF draws through `rasterize` matches the canvas inside a moved, faded, or color-shifted group.

`commands` now hold the transform, alpha, and color matrix of the groups around what is drawn, and the pixels are placed as they come.

A hook that draws `commands` whole needs no change. One that read the first command as the shader or the effects group itself finds it inside a group.

<!-- entry: fix visual behavior -->
