---
'@weasel-js/renderer': patch
---

An inner or outer stroke on a fill with many long, thin triangles falls back to the stencil promptly instead of stalling the frame.

<!-- entry: fix perf -->
