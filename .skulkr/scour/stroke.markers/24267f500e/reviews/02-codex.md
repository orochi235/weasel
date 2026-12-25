## Rect-shaped registered markers lose their geometry
- where: packages/stroke/src/markerHeads.ts:55 (markerShape)
- scenario: Register a marker whose path callback returns a RectPath, as its declared return type permits. markerShape casts the rectangle to PolygonPath without converting it and returns an object with no polygon commands or coordinates. A caller using markerShape as documented receives an invalid polygon.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: line
- cause: path type assertion in place of conversion
- confidence: sure

## Marker reach scales constant geometry as though it were proportional to size
- where: packages/stroke/src/markerHeads.ts:201 (measureUnitReach)
- scenario: Register a marker whose callback returns a constant circle of radius 10, which MarkerCtx explicitly permits. With marker size 0.25, the drawn circle still reaches 10 units from its anchor, but markerReach budgets about 3.54 units, allowing culling or grab bounds to omit visible ink.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: design
- cause: assumed linear scaling of arbitrary callbacks
- confidence: sure

## Marker placement discards a polygon's coordinate origin
- where: packages/stroke/src/markerHeads.ts:55 (markerShape)
- scenario: Register a marker whose callback builds a triangle with vertices (0,0), (-8,2), and (-8,-2), using PathBuilder.setOrigin(-8, 0) to store it. The triangle's tip should sit at the marker anchor. Stripping the origin without rebasing the offsets shifts the tip eight units along the marker axis. Reach measurement still reads the original coordinates.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: function
- cause: origin stripped without rebasing coordinates
- confidence: sure

## A fixed-angle inset head can lose contact with its shaft
- where: packages/stroke/src/markerHeads.ts:145 (markerPlacements)
- scenario: Register a triangle with its tip at the anchor, its rear base one size unit back, an inset of one, and orient: 0. On an upward vertical line the shaft stops one unit short vertically, and markerSites extrapolates vertically back to the original endpoint. markerPlacements rotates the head horizontally around that point, leaving its rear base beside the endpoint instead of at the shaft cut.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts, packages/stroke/src/markerSites.ts
- size: function
- cause: seating uses the automatic angle before fixed orientation overrides it
- confidence: sure

## Inward offsets cut grooves along interior contour edges
- where: packages/stroke/src/offsetPath.ts:35 (offsetPath)
- scenario: Fill two same-winding overlapping rectangles with nonzero fill, one spanning x=0–60 and the other x=40–100, both spanning y=0–100. An inward offset of 5 should yield a single rectangle spanning x=5–95 and y=5–95. The stroke band also traces x=40 and x=60, so subtraction cuts through the middle of the filled region.
- evidence: read
- severity: medium
- fix: packages/stroke/src/offsetPath.ts
- size: function
- cause: band follows authored contours before resolving the filled region
- confidence: sure

## Stroke edge queries return edges inside dash gaps
- where: packages/stroke/src/strokeEdge.ts:123 (drawnRuns)
- scenario: Query (15,2) on a horizontal butt-capped path starting at x=0 with width 4 and dash [10,10]. nearestStrokeEdge returns a zero gap at x=15, where no edge is drawn. The closest drawn edges stop at x=10 or begin at x=20.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: function
- cause: edge search skips dash splitting
- confidence: sure

## Outer edge queries select the wrong side of a curved segment
- where: packages/stroke/src/strokeEdge.ts:167 (inkedSide)
- scenario: Use a closed polygonal path with a convex circular arc whose flattened chords all span substantial lengths, such as a circle approximated with a coarse flattenTolerance. Both sides of a chord midpoint can lie inside the true curve because the fixed 0.001-unit probe is much smaller than the chord's sagitta. If the longest chord is traversed with the interior on its left, the right-side probe still reads as interior and outer alignment selects the inward normal for the entire contour.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: function
- cause: probing the true fill at a flattened chord midpoint
- confidence: likely

## Aligned edge queries can return an edge beyond the clipped fill
- where: packages/stroke/src/strokeEdge.ts:79 (nearestStrokeEdge)
- scenario: An inner stroke of width 12 on a 100-by-8 rectangle fills its entire interior. At the midpoint of the long side, the search computes a 12-unit inward edge distance, placing the proposed edge outside the shape. The rendered ribbon is clipped to the fill, whose opposite side is only 8 units away.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: doubled side widths are returned without fill clipping
- confidence: sure

## Files read

packages/stroke/src/alignedRibbonStroke.ts
packages/stroke/src/index.ts
packages/stroke/src/markerHeads.ts
packages/stroke/src/markerInset.ts
packages/stroke/src/markerSites.ts
packages/stroke/src/offsetPath.ts
packages/stroke/src/pbt.fixture.ts
packages/stroke/src/strokeAtScale.ts
packages/stroke/src/strokeEdge.ts

<!-- done: 8 findings, files read: 9 -->
