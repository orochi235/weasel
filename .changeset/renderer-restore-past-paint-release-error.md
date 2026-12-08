---
'@weasel-js/renderer': patch
---

A renderer whose paint kind throws from its release callback during a WebGL context restore still rebuilds every GPU resource and draws again, then rethrows the error.

<!-- entry: fix -->
