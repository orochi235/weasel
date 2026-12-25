---
'@weasel-js/renderer': patch
---

A mipmapped target keeps its mipmaps through a clear or a draw that writes none of its pixels

That covers a scissor with no area on the target, on both backends, and on WebGPU an attachment the shader has no output for.

<!-- entry: fix -->
