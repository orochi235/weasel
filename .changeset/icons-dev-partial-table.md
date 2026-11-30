---
'@weasel-js/icons-plugin': patch
---

A dev server skips an icon table caught while its generator rewrites it, with a warning, rather than failing the module that imports it; the finished table arrives on its own.

<!-- entry: fix -->
