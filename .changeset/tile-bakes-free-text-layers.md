---
'@weasel-js/renderer': patch
---

A tile bake frees the text-layer buffers it built as it ends, so a renderer that only bakes tiles no longer holds every baked tile's text.

<!-- entry: fix -->
