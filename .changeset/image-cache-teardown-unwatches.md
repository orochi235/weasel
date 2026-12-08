---
'@weasel-js/renderer': patch
---

A disposed renderer, or one whose context was lost, no longer keeps a texture record alive for every image source that outlives it.

<!-- entry: fix -->
