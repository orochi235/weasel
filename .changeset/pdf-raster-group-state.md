---
"@weasel-js/pdf": patch
---

What a PDF draws through `rasterize` matches the canvas inside a group with a transform, an alpha, or a color matrix: `commands` now hold that group's own values, and the pixels are placed as they come.

A hook that draws `commands` whole needs no change. One that read the first command as the shader or the effects group itself finds it inside a group.

<!-- entry: fix visual behavior -->
