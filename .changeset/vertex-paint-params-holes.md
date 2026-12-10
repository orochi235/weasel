---
'@weasel-js/editing': patch
---

`setVertexColor` ignores an `rgba` with a missing entry, and `setStrokeWidth` a `vertexWidths` with one, rather than writing an undefined channel or width.

<!-- entry: fix rank=-5 -->
