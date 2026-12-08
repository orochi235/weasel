---
'@weasel-js/renderer': patch
---

A renderer whose WebGL context is lost no longer limits `maxImageTextureSide()` or answers for its images when its image minification changes before the context comes back.

<!-- entry: fix -->
