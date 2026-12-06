---
'@weasel-js/forge': patch
---

`watchRecovery()` stops serving a module whose file was deleted with no file event, on a server with `server.hmr: false` too.

<!-- entry: fix -->
