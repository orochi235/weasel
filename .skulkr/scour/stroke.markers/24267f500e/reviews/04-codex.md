## Marker placement discards a registered path's coordinate origin
- where: packages/stroke/src/markerHeads.ts:55 (markerShape)
- scenario: A registered custom head returns a polygon with local coordinates around zero and an origin of (10, 0) so its tip lies ten units ahead of its anchor. The head draws around the anchor because markerShape drops the origin. Its geometry should preserve the offset encoded in the returned Path.
- evidence: read
- severity: medium
- size: function
- cause: stripping origin without converting local coordinates
- confidence: sure

## Marker reach assumes every registered head scales with size
- where: packages/stroke/src/markerHeads.ts:201 (measureUnitReach)
- scenario: A marker entry returns a constant radius-8 shape, a use explicitly allowed by MarkerCtx, and a stroke references it at size 0.25. Placement still draws the full shape while markerReach reports only a quarter of its unit-size bounds, allowing culling while the head is visible.
- evidence: read
- severity: medium
- size: design
- cause: multiplying unit-size bounds for an arbitrary path callback
- confidence: sure

## A fixed-angle marker can miss the cut end of its shaft
- where: packages/stroke/src/markerHeads.ts:145 (markerPlacements)
- scenario: Register a square spanning x = -2 to 0 and y = -1 to 1, with inset 2, orient π/2 and size 1. On a horizontal line ending at (100, 0), its shaft stops at (98, 0). The marker is moved forward from that cut along the horizontal tangent and then rotated at (100, 0), so its leftmost ink is at x = 99 and leaves a gap. Its attachment offset must follow the orientation used to draw it.
- evidence: read
- severity: medium
- size: function
- cause: seating along the automatic angle before applying the fixed angle
- confidence: sure

## Shrinking a filled path cuts holes around interior contours
- where: packages/stroke/src/offsetPath.ts:34 (offsetPath)
- scenario: Shrink a nonzero-filled path with two nested clockwise square subpaths by 5. The inner square contributes winding but is surrounded by fill on both sides, so shrinking the filled region should only move the outer boundary. Stroking every source contour and subtracting that band removes a ring around the inner square.
- evidence: read
- severity: medium
- size: function
- cause: using source contours as the boundary of the filled region
- confidence: sure

## Asymmetric stroke edge queries can return the farther edge
- where: packages/stroke/src/strokeEdge.ts:96 (nearestStrokeEdge)
- scenario: On a horizontal centered stroke with left distance 1 and right distance 9 at both endpoints, query an interior point 0.5 units to the right of the centerline. The left edge is 1.5 units away and the right edge is 8.5 units away. The side is chosen by the sign of the centerline distance, so the right edge wins without comparing distances.
- evidence: read
- severity: medium
- size: function
- cause: choosing a side before measuring the two edge distances
- confidence: sure

## A self-crossing aligned stroke reports ink on the wrong side of a segment
- where: packages/stroke/src/strokeEdge.ts:82 (nearestStrokeEdge)
- scenario: An inner stroke on the bow tie (0,0) → (100,100) → (0,100) → (100,0) → close has fill on opposite sides of the first diagonal before and after its crossing. The hit test samples one side once for the entire run, so a query near at least one half of that diagonal measures an edge on the uninked side.
- evidence: read
- severity: medium
- size: design
- cause: treating the fill side as constant across a subpath
- confidence: sure

## Reseating a head around a turn can move ink beyond its reported reach
- where: packages/stroke/src/markerSites.ts:142 (seated)
- scenario: Put a size-10 arrow at the end of the polyline (0,0) → (25,0) → (25,5) → (5,5). Its inset of 30 cuts back to (20,0), and the head then points right with its tip at (50,0). The path bounds plus the arrow's reported reach can cover this case, but from the documented anchor (5,5) the tip is already over 45 units away, exceeding markerReach's roughly 34 units. Consumers relying on the documented vertex-relative reach can miss the tip.
- evidence: read
- severity: low
- fix: packages/stroke/src/markerHeads.ts
- size: function
- cause: reach excludes movement of the marker anchor from the endpoint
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
<!-- done: 7 findings, files read: 9 -->
