---
'@weasel-js/stroke': patch
---

An inner or outer stroke on a rect with `vertexWidths` or a `nib` stays on its side of the rect and flush with its edge, rather than crossing the edge where a vertex is wider than the stroke and pulling away from it where narrower.

<!-- entry: fix visual -->
