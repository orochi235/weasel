---
"@weasel-js/geom": minor
"@weasel-js/stroke": minor
---

`tessellate` and `tessellateStroke` number a mesh's anchors by the path as authored when it has cut corners, so per-anchor colors read straight through `anchorA` and `anchorB`. `withAuthoredAnchors` does the same for a mesh built from a corner-resolved path.

<!-- entry: rank=3 fix api -->
