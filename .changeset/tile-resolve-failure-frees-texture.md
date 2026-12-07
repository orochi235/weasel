---
'@weasel-js/renderer': patch
---

A tile bake that fails while resolving frees the texture it was resolving into, rather than holding it until the renderer is disposed.

<!-- entry: fix -->
