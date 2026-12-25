## A marker returned as a rectangle violates the markerShape return type
- where: packages/stroke/src/markerHeads.ts:55 (markerShape)
- scenario: Register a marker whose path callback returns a normal RectPath. The callback type accepts it, and markerShape returns it with kind rect under a PolygonPath cast. A caller reading markerShape(...).commands.length as the exported type permits throws, because the rectangle has no commands.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: cast in place of path conversion
- confidence: sure

## Unit-size reach can underestimate a marker drawn at its actual size
- where: packages/stroke/src/markerHeads.ts:201 (measureUnitReach)
- scenario: Register a marker that returns a constant rectangle extending 12 units behind its anchor, as MarkerCtx explicitly allows. Put it on a stroke of width 0.5 with no explicit marker size. The head still extends 12 units, but markerReach multiplies the unit-size bound by 0.5, so culling and grab reach can miss part of the head.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: reach assumes the path callback scales linearly with size
- confidence: sure

## A fixed-angle inset head can separate from its shaft
- where: packages/stroke/src/markerHeads.ts:145 (markerPlacements)
- scenario: Register an arrow with a 3-unit inset, its base at local x=-3, and orient set to π/2. On a horizontal line ending at (20,0), the ribbon cuts at (17,0) and the head keeps its tip at (20,0). Rotating it afterward puts its base at (20,-3), so the base misses the cut. Translate the fixed-angle head from the cut using its final orientation so its base meets the shaft.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerSites.ts
- size: function
- cause: seating translation uses the tangent before the fixed angle replaces it
- confidence: sure

## A seated marker can extend outside the reported reach
- where: packages/stroke/src/markerHeads.ts:248 (markerReach)
- scenario: Use an end marker of size 10 with inset 3 and linear geometry from x=-3 to x=10 marker units on M0 0 L100 0 L100 29. The ribbon cuts at (99,0), and the head is seated at (129,0), pointing right. Its forward point reaches x=229, beyond x≈200 from padding the path bounds by the reported marker reach.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: reach includes the shape radius but omits the seating translation
- confidence: sure

## Marker overlap order changes when a view stretches
- where: packages/stroke/src/markerHeads.ts:133 (markerPlacements)
- scenario: On a short open polyline use overlapping world-size start and end markers and a screen-size mid marker with distinct opaque fills. A uniform view emits start, mid, end. A stretched view groups the two world markers and emits start, end, mid, so the mid marker now covers the end marker wherever they overlap. The renderer paints the placements in returned order, so the stacking order should stay stable across views.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: grouping by metric changes paint order
- confidence: sure

## Inward offsets cut grooves along interior contours that do not bound the fill
- where: packages/stroke/src/offsetPath.ts:35 (offsetPath)
- scenario: Shrink a nonzero-filled path containing a 100-by-100 square and a smaller, entirely nested square with the same winding by 2 units. The input fills the whole larger square. The function strokes both command contours and subtracts both bands, leaving a hollow groove around the nested square. Shrinking the filled region should only move the outer boundary.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: strokes authored contours before resolving the filled region boundary
- confidence: sure

## Aligned edge hits report ink on a straight line whose inner stroke is empty
- where: packages/stroke/src/strokeEdge.ts:75 (nearestStrokeEdge)
- scenario: Give an open straight path an inner-aligned width-4 stroke and query beside its middle. The inner outline is clipped to the path's fill, which has zero area. nearestStrokeEdge nevertheless picks one side based on the containment probe and reports an edge 4 units away, so the width editor can acquire an edge that is absent from the drawing. Outer alignment on the same path keeps both sides of the doubled ribbon, while the query reports only one.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: assumes every subpath separates filled and unfilled regions
- confidence: sure

## Repeated endpoint vertices bypass butt and square cap handling
- where: packages/stroke/src/strokeEdge.ts:101 (nearestStrokeEdge)
- scenario: Query a width-10 butt stroke of M0 0 L0 0 L20 0 at (-3,0). The initial zero-length span is skipped and the first nonzero span is no longer index zero. The query falls through to radialGap and reports -2, inside ink, even though the butt stroke stops at x=0. Cap classification should use the first and last nonzero spans, as ribbon expansion does.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: cap checks use raw segment indices after skipping degenerate spans
- confidence: sure

## Marker geometry moves when its path is rebased
- where: packages/stroke/src/markerHeads.ts:55 (markerShape)
- scenario: Return a triangle built with PathBuilder.setOrigin(10, 0), with its tip authored at (0,0). The stored tip is (-10,0). markerShape drops the origin without adding it back, so an end marker on an eastbound line renders its tip 10 units behind the intended anchor. Marker placement should produce the same geometry for either storage origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: discards the path origin without rebasing coordinates
- confidence: sure

## Width editing finds edges in dash gaps
- where: packages/stroke/src/strokeEdge.ts:120 (drawnRuns)
- scenario: Give a 100-unit horizontal line width 4, a butt cap and dash [10,10]. Query (15,2), in the first gap. Width editing gets gap 0 and can acquire the invisible segment because drawnRuns only applies trim. Its edge candidates should follow the dash runs and their caps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit runs omit dash splitting
- confidence: sure

## Round cap hit testing uses the wrong center for asymmetric widths
- where: packages/stroke/src/strokeEdge.ts:104 (nearestStrokeEdge)
- scenario: Give both ends of a horizontal open line left width 2 and right width 8 and use round caps. At the start, the ribbon constructs a semicircle of radius 5 centered at (0,3). Query (-7,3). The function measures from (0,0) against the right width 8 and reports a negative gap, but the point is 2 units outside the actual cap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cap radius is treated as one side's width and the cap center stays on the path
- confidence: sure

## An authored mid vertex coincident with the start or end loses its marker
- where: packages/stroke/src/markerSites.ts:108 (markerSites)
- scenario: Put a mid marker on M0 0 L0 0 L20 0. The second authored anchor is interior, and the outgoing segment supplies a direction. prevDistinct finds no incoming direction and the function drops the marker altogether. The mid marker should use the available direction at the repeated vertex, as endpoint orientation already does for a zero-length neighboring segment.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing one side of the bisector suppresses the placement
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

<!-- done: 12 findings, files read: 9 -->
