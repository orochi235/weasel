## A stretched solid stroke can be visible where point picking misses it

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: Give the unfilled horizontal path from (0, 0) to (100, 0) a width-10 solid stroke and a pose transform of [1, 0, 0, 4]. The painted body reaches 20 world units above and below the line. A zero-tolerance pick at (50, 15) misses because the world silhouette is tested with the local half-width of 5. The same stroke with a long dash covering that point goes through the framed region path and hits.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: Local stroke reach applied to a world outline
- confidence: sure

## Marker-only picks measure trim lengths after stretching the path

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:55 (inkCovers)
- scenario: Put a marker with its own paint at the end of a marker-only 100-unit horizontal path, trim the end to { length: 50 }, and stretch the pose horizontally by 2. The canvas puts the head at the transformed local midpoint. Point picking runs markerPlacements on the transformed 200-unit line and applies the 50-unit trim again there, moving the clickable head 50 world units back along the line. Area picking builds the head from local geometry and finds it at the painted location.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: Marker placements rebuilt in the wrong frame
- confidence: sure

## Point picking misses the visible tip of a solid miter join

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:59 (inkCovers)
- scenario: Give an unfilled 100-by-100 rect at the origin a centered width-10 stroke with the default miter join. The stroke covers (-4, -4) at its top-left corner, but a zero-tolerance point pick misses because that point is more than 5 units from either segment.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: Distance envelope omits the miter wedge
- confidence: sure

## A point beside the thin end of a tapered stroke hits empty space

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:58 (inkCovers)
- scenario: Use per-anchor widths [2, 20] on a solid 100-unit horizontal path, as in the taper supported by StrokeAndFillDemo. At (5, 8) a zero-tolerance pick hits even though the local half-width there is about 1.45. The widest anchor gives the entire path a pick reach of 10.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: Stroke-wide maximum replaces interpolated edge widths
- confidence: sure

## A large arrowhead makes empty space along the shaft clickable

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:58 (inkCovers)
- scenario: A 200-unit horizontal path has a width-2 painted stroke and an arrow end marker sized at 10, whose geometry is far from x=50. A zero-tolerance pick at (50, 8) hits because the same outset includes the arrow's radius everywhere along the shaft. At x=50 the only painted ink is within one unit of the centerline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: Marker reach used as shaft width
- confidence: sure

## Point picking rejects the visible outer corner of a square cap

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:105 (outlineWithin)
- scenario: A horizontal width-10 solid line from (0, 0) to (100, 0) with square caps paints (104, 4). The zero-tolerance pick misses because the distance to the endpoint exceeds 5. A round cap would leave that point outside the ink.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: Endpoint distance imposes a round cap
- confidence: sure

## A marker-only arrow is clickable in the blank area in front of its tip

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:121 (headsCover)
- scenario: Use the self-painted arrow drawing from strokedBounds.test.ts, which extends backward from its tip, at the end of a marker-only horizontal path. A zero-tolerance click just in front of the painted tip hits because the marker is tested as a full disc around its placement. The area pick uses the arrow geometry and leaves that point clear.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: function
- cause: Bounding radius substitutes for marker geometry
- confidence: sure

## Selection bounds can miss a square cap on a trimmed mixed-width rect under shear

- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:185 (capReach)
- scenario: Stroke a 100-by-100 rect at the origin with width { px: 2 }, four vertex widths of 20, bevel joins and square caps. Use a local-to-screen map [1, 0, 4, 1] and trim the path to its first 25 local units. At the start of the top edge the screen-space cap corner (-10, 10) maps back to (-50, 10). The untrimmed bevel ribbon reaches only to x=-40 and the cap estimate grows the rect left by about 20. The selection box omits the painted corner even for the authored trim because no marker triggers measurement of the trimmed ribbon.
- evidence: read
- severity: medium
- size: function
- cause: Cap envelope treats metric-built world widths as local isotropic offsets
- confidence: likely

## Point picking misses the inside half of a painted mid marker

- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:58 (inkCovers)
- scenario: Give an unfilled 100-by-100 rectangular path a centered width-2 solid stroke and markerMid { key: 'dot', size: 10 }. The dot at (100, 0) paints (96, 4), but the zero-tolerance point pick uses the one-unit inset reserved for the shaft and misses. The marker reach is applied only outside the outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: Painted heads omitted from the interior hit test
- confidence: sure

## A single butt-capped dash enlarges selection bounds on all four sides of a rect

- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:163 (poseOutlineDrawnBounds)
- scenario: An untrimmed 100-by-100 rect has a centered width-20 stroke with cap 'butt' and dash [10, 1000]. Only the first 10 units of the top edge are stroked. The rect shape and fallback painters grow the selection box by 10 on all sides, although only the top needs growth. The data-path painter on the same rect uses the mesh and grows only the top.
- evidence: read
- severity: low
- size: line
- cause: Uniform outset fast path ignores butt-capped dash gaps
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 10 findings, files read: 6 -->
