---
'@weasel-js/renderer': patch
---

A tile bake frees the effect buffers it made as it ends, and takes back one a throw left borrowed, so baking tiles of changing sizes no longer piles them up.

<!-- entry: fix -->
