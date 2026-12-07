---
'@weasel-js/renderer': patch
---

A retained group holding a custom shader that reads `gl_FragCoord` without `u_fragOrigin` is drawn straight through rather than retained, so its pattern no longer restarts every 1024 device pixels.

<!-- entry: fix visual behavior -->
