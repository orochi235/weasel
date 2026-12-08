---
'@weasel-js/renderer': patch
---

A renderer whose paint kind throws from its release callback still frees its programs, textures, and buffers on `dispose()`, then rethrows the error.

<!-- entry: fix -->
