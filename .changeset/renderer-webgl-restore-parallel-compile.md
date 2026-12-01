---
'@weasel-js/renderer': patch
---

On WebGL, programs built after a context restore compile in the background again where the browser offers it, without logging a WebGL error while they do.

<!-- entry: fix -->
