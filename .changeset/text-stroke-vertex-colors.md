---
'@weasel-js/renderer': patch
---

A centered stroke on outlined text draws its per-anchor `vertexColors`, as the same stroke on a path does, rather than painting the whole outline in the stroke's own paint.

<!-- entry: fix visual -->
