## `arrow-concave` insets to its back tips, leaving a gap between the line and the notch vertex
- where: packages/stroke/src/strokeMarkerShapes.ts:93 (BUILTIN_MARKERS, `arrow-concave`)
- scenario: `markerEnd: 'arrow-concave'`, butt cap (the default). The head is `(0,0),(-3,-1.5),(-2,0),(-3,1.5)`, so on the line's axis it begins at x = -2 (the notch vertex), and at the ribbon's edges (y = ±0.5 units) its back edge sits at x ≈ -2.33. `inset: 3` stops the ribbon at x = -3, so the strip from x = -3 to the notch edge, the line's full width, is covered by neither the ribbon nor the head: the line visibly stops a stroke-width short of the arrowhead. Inset 2 (the notch vertex) leaves no gap and still keeps the line's end inside the head (the head's front edges at y = ±0.5 sit at x = -1). The ribbon cache test that pins it says it assumed `arrow` and `arrow-concave` share an inset, which the shapes do not support.
- evidence: read (geometry worked by hand; `strokeMarkerShapes.test.ts:41` pins the value 3, `strokeMeshCache.test.ts:158` depends on it)
- severity: medium
- fix: packages/stroke/src/strokeMarkerShapes.ts, packages/stroke/src/strokeMarkerShapes.test.ts, packages/renderer/src/cache/strokeMeshCache.test.ts
- size: line
- cause: inset taken from the back tips, not the notch
- confidence: likely

## Marker insets ignore the line's cap, so a round or square cap shows inside hollow heads and past open ones
- where: packages/stroke/src/strokeMarkerShapes.ts:107 (BUILTIN_MARKERS: `triangle-hollow`, `diamond-hollow`, `arrow-open`, `crow-one`, `crow-many`, `crow-one-many`)
- scenario: a line with `cap: 'round'` or `'square'` and `markerEnd: 'triangle-hollow'`. The ribbon stops at x = -4 (the back edge), and the cap then runs half a width (0.5 units) further, to x = -3.5. The outline (width 0.5) covers only to x = -3.75, so the cap's end shows inside the hollow, which the inset's own comment says it exists to prevent. `diamond-hollow` behaves the same at its back vertex. With `cap: 'square'`, `arrow-open` (inset 0) puts the cap's square corners at (0.5, ±0.5), outside the round join at the V's tip, so they show past the arrowhead; the crow's-foot heads with inset 0 show a stub past the anchor in the same way. Nothing on the inset path accounts for the cap: `markerInset` returns `entry.inset * size`, and `tessellate/insets.ts` never reads `cap`.
- evidence: read
- severity: low
- fix: packages/stroke/src/markerInset.ts (add the cap's reach to a nonzero inset, or clamp the ribbon's cap at a marker end)
- size: function
- cause: inset measured for a butt cap only
- confidence: likely

## `strokeToPath` flattens an aligned stroke's ribbon and its marker heads differently, so heads on a curve miss the line's end
- where: packages/stroke/src/strokeToPath.ts:69 (outlineOf)
- scenario: an open cubic path with `align: 'outer'` (or `'inner'`), a thick width and `markerEnd: 'arrow'`. The cut ribbon is tessellated with `width: width * 2`, so `strokeFlattening` flattens with `offset: width`, while `markerHeads(path, sized, width, …)` flattens with `offset: width / 2`. The two flattenings give different last chords, so the head's angle and anchor (`markerSites` on the head's polyline) differ from the direction and end of the ribbon's last segment, and the inset is measured along a different polyline. The result: the head sits slightly turned and shifted against the line it caps, although `markerHeads` documents that the heads "land on the same flattened vertices the stroke did".
- evidence: read
- severity: low
- fix: packages/stroke/src/strokeToPath.ts (pass the ribbon's width to `markerHeads`' flattening, or flatten once and hand both the polylines)
- size: function
- cause: doubled width feeds only the ribbon's flattening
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
