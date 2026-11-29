---
'@weasel-js/renderer': patch
---

A retained group drawn in several tiles reuses each tile's culled copy of a nested group from one redraw to the next, so the caches keyed on those groups hit instead of walking their contents again on every tile of every frame.

<!-- entry: perf -->
