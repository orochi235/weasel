---
'@weasel-js/renderer': patch
---

On WebGL, reading back a canvas whose context lacks `preserveDrawingBuffer` warns in development, since a late read answers zeros.

<!-- entry: fix -->
