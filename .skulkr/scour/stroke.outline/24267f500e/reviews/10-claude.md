# Findings: stroke_2

## A round- or square-capped line shows through the hollow heads, and runs past the anchor of inset-0 heads
- where: packages/stroke/src/strokeMarkerShapes.ts:131 (BUILTIN_MARKERS: `triangle-hollow`, `diamond-hollow`; also `bar`, `crow-one`, `crow-many`, `crow-one-many`, `arrow-open`)
- scenario: `{ width: 2, cap: 'round', markerEnd: 'triangle-hollow' }`. The inset is 4.25 units, the back vertex's outline centerline (the triangle is moved back 0.25, outline 0.5 wide, so its inner edge sits at −4.0). The tessellator caps the trimmed end with the stroke's own cap (`tessellate/stroke.ts:104`, `cap: stroke.cap ?? 'butt'`; nothing in `markerInset`/`insets.ts` switches a trimmed end to butt), so the round or square cap reaches 0.5 units past the trim, to −3.75: 0.25 units of line show inside the hollow. The file's header ("a hollow one's stops it at the back edge, so the line does not show through") only holds for `cap: 'butt'`. The same cap overshoot puts ink 0.5 units past the anchor (positive X) for every inset-0 head (`bar`, `crow-one`, `crow-many`, `crow-one-many`), against "no ink sits at positive X", and with `cap: 'square'` it pokes the line's square corners at (0, ±0.5) out past `arrow-open`'s rounded tip (the tip's round join covers only radius 0.5 around (−0.5, 0)). Should: the line's end lies inside the head whatever the cap: either the trimmed end is drawn butt when a marker sits there, or the inset adds the cap's reach.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerInset.ts, packages/stroke/src/tessellate/stroke.ts
- size: function
- cause: inset measured for a butt end; caps not accounted for
- confidence: likely

## `flattenTolerance` is applied in the frame's units, not the path's, when `frame` is given
- where: packages/stroke/src/strokeToPath.ts:52 (strokeToPath)
- scenario: `strokeToPath(circlePath, stroke, { frame: scale(10), flattenTolerance: 0.25 })`, where the frame (a node's `poseFrameOf` with a 10× scale) takes frame units to path units. The path is mapped by `invert(frame)` into frame units, flattened there with tolerance 0.25 (frame units), and mapped back by `frame`: the chords stray up to 2.5 path units from the curve, 10× what `StrokeToPathOptions.flattenTolerance` documents ("in the path's units"). The same holds for the documented `{ px }` case (frame = inverse view scale): zoomed out to 0.1, the outline is 10× coarser than asked. Marker heads (`markerHeads(…, tolerance)`) are flattened at the same wrong tolerance. Should: divide the tolerance by the frame's scale (e.g. its largest singular value, or √|det| as a cheaper bound) before tessellating in frame space.
- evidence: read
- severity: medium
- size: line
- cause: tolerance not mapped into frame space
- confidence: likely

## Files read
packages/stroke/src/strokeMarkerShapes.ts
packages/stroke/src/strokeMarkers.ts
packages/stroke/src/strokeToPath.ts
packages/stroke/src/tessellate/dash.ts
packages/stroke/src/tessellate/expandPolyline.ts
packages/stroke/src/tessellate/flattening.ts
packages/stroke/src/tessellate/innerJoins.ts

<!-- done: 2 findings, files read: 7 -->
