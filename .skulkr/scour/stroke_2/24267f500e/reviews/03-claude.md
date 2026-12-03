## `arrow-concave`'s inset of 3 stops the line a full stroke width short of the head's notch
- where: packages/stroke/src/strokeMarkerShapes.ts:96 (BUILTIN_MARKERS, `arrow-concave`)
- scenario: `markerEnd: 'arrow-concave'` on a stroke of any width. The ribbon stops 3 units behind the anchor (`markerInset` = inset × size, size = width), but the head's concave back reaches the line's axis only at x = −2. At the ribbon's edges (y = ±0.5) the back edge from (−2, 0) to (−3, ±1.5) sits at x ≈ −2.33. So a band about 1 unit long and the full line width, between x = −3 and the notch, is painted by neither the ribbon nor the head: a visible hole between line and arrowhead. With inset 2, the ribbon's end corners (−2, ±0.5) lie inside the head (its front edge is at x = −1 at y = 0.5), so nothing shows. The same gap appears in `strokeToPath`'s outline, which unions the same ribbon and head.
- evidence: read (geometry worked out from the polygon `[0,0, -3,-1.5, -2,0, -3,1.5]` and `markerInset` in packages/stroke/src/markerInset.ts:36)
- severity: medium
- fix: packages/stroke/src/strokeMarkerShapes.ts
- size: line
- cause: inset set to the barb tips, not the notch
- confidence: likely

## The filled `diamond`'s inset of 4 leaves two wedge-shaped holes where the line meets its back vertex
- where: packages/stroke/src/strokeMarkerShapes.ts:109 (BUILTIN_MARKERS, `diamond`)
- scenario: `markerEnd: 'diamond'`. The ribbon stops at x = −4, the diamond's back point. The diamond's back edges run from (−4, 0) to (−2, ±1.2), so at the ribbon's edge (|y| = 0.5) the diamond starts only at x = −4 + 0.5/0.6 ≈ −3.17. The two triangles between the ribbon's square end and the diamond's slanted back edges (up to about 0.83 × 0.5 stroke widths each) are left unpainted, which shows as notches in the background where line and head meet. Filled heads should be inset to a point where the ribbon's end lies inside the head: anywhere from about −3.17 to −0.83, e.g. inset 2 at the widest point. `triangle-hollow` and `diamond-hollow` need the back-edge inset so the line doesn't show through the hollow. The filled diamond has no such reason, but copies the value.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeMarkerShapes.ts
- size: line
- cause: hollow head's inset copied onto filled variant
- confidence: likely

## The filled `circle`'s inset of 2 leaves small gaps beside its back point
- where: packages/stroke/src/strokeMarkerShapes.ts:125 (BUILTIN_MARKERS, `circle`)
- scenario: `markerEnd: 'circle'` (radius 1, centered at −1). The ribbon stops at x = −2, the circle's back point. At the ribbon's edge (|y| = 0.5) the circle starts at x = −1 − √0.75 ≈ −1.87, so two slivers about 0.13 units deep are painted by neither the ribbon nor the circle. These are visible on thick strokes. An inset of 1 (the center) closes them.
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeMarkerShapes.ts
- size: line
- cause: inset to the back point, not inside the head
- confidence: likely

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 3 findings, files read: 7 -->
