---
'@weasel-js/stroke': patch
---

The edge queries find an inner or outer stroke's ink on the side the renderer draws it, along a self-crossing contour, an overlap, and a coarsely flattened curve.

`nearestStrokeEdge` and `strokeEdgesAtAnchors` read the inked side where they measure, on the stroke's own flattening and under the path's fill rule. An edge buried in an overlap can report both sides inked, or none.

<!-- entry: fix -->
