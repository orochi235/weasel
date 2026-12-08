---
'@weasel-js/renderer': patch
---

Renderers made and dropped without `dispose` no longer leave an entry each behind in the image cache's module-level registry.

<!-- entry: fix -->
