## A move-only part can suppress the fill of a joined open outline
- where: packages/geom/src/paths/pathOrigin.ts:190 (holdsOpenSubpath)
- scenario: Join a path consisting only of M0 0 with openFill 'none' before an open triangle with openFill 'close'. The isolated move has no edges or fill, but counts as the first open part and causes the triangle to lose its fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an open pen is treated as an open drawable contour
- confidence: sure

## Rebasing a part can shift the corner metadata of later anchors
- where: packages/geom/src/paths/pathOrigin.ts:172 (joinedCorners)
- scenario: Join a path near zero with a part at origin x=200000 that begins M(0,0), draws a cubic ending at local (0.001,0), closes, then starts another subpath with a corner spec. The common origin puts the two nearly coincident local x coordinates about 100000 units away, where they round to the same float32. The joined stream folds the cubic endpoint into its start. The corner index was copied before rebasing and is now one anchor too late.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner indexing uses the source instead of the written command geometry
- confidence: sure

## Closed dots lose all positive-width repeat copies
- where: packages/geom/src/paths/repeatAlongPath.ts:64 (stationsAlongPath)
- scenario: Repeat a rectangle on a closed zero-length contour such as M5 5L5 5Z with default options. All copies share a station, but their positive width makes the clipping helper mark each as past the end of a zero-length lap. The result is empty even though the measured path has a point and the even-spread request specifies five copies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-length closed runs use ordinary lap clipping
- confidence: likely

## Reach can skip the first boundary even when the endpoint is visibly short of it at high zoom
- where: packages/geom/src/paths/reachPath.ts:137 (crossingPieces)
- scenario: Extend M14990 0L15000 0 in tangent mode toward vertical boundary strokes at x=15000.01 and x=15001. The first boundary is distinguishable in float32 there but falls inside the 0.015 distance cutoff, so the end reaches the second boundary instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a conservative contact threshold excludes all nearby intersections
- confidence: sure

## Reach reports the intended circular arc length for the cubic it actually appends
- where: packages/geom/src/paths/reachPath.ts:149 (crossingPieces)
- scenario: In curvature mode, an endpoint heading right with curvature 0.01 reaches a horizontal boundary at the top of its quarter turn, 100 units down. The generated quarter-circle cubic has arc length about 157.102 units, but the helper reports the ideal circle length about 157.080. The same discrepancy affects whether the returned geometry travels farther than a finite maxDistance.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathEndExtension.ts
- size: function
- cause: crossing distances normalize cubic travel to nominal extension length
- confidence: sure

## Resampling changes a smooth editable anchor into a corner on straight geometry
- where: packages/geom/src/paths/resamplePath.ts:222 (fitPiece)
- scenario: Resample M0 0C3 0 7 0 10 0C13 0 17 0 20 0 with count 3. The middle anchor has opposed handles and passes isAnchorSmooth. Both spans are accepted as lines, so the output still has a middle anchor at x=10 but it has no handles and isAnchorSmooth now returns false, changing what a subsequent keepCorners resample does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the line shortcut discards edit handles
- confidence: sure

## The resampling ceiling does not limit the number of anchors written
- where: packages/geom/src/paths/resamplePath.ts:156 (allocate)
- scenario: Resample a detailed imported open zigzag with 10,001 corner anchors using the default keepCorners and count 10,000 or a small spacing. The mandatory spans already exceed the documented ceiling, and the early return still writes every corner. The implementation also allows subsequent fit subdivision beyond the allocated count.
- evidence: read
- severity: low
- fix:
- size: design
- cause: only the optional allocation is capped
- confidence: sure

## Tangent fitting falls back to long handles when both constrained optima are at the floor
- where: packages/geom/src/paths/schneiderFit.ts:237 (heldAboveFloor)
- scenario: Fit collinear x samples [0, 3, 7, 10] with parameters [0, 0.25, 0.75, 1], passes 0, and outward tangents (-1,0) at the start and (1,0) backward from the end. The unconstrained fit asks for negative lengths. The best nonnegative fit puts both handles at their minimum; the code instead extends both handles a third of the chord outside the endpoints, increasing the error and introducing endpoint reversals.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the constrained solve omits the both-active case
- confidence: sure

## Tracked resampling sends a nonexistent source point to downstream attribute remapping
- where: packages/geom/src/paths/resamplePath.ts:80 (resamplePathTracked)
- scenario: Resample a polygon whose first command is L(10,0), using count 3. Its implicit start at (0,0) has no stored source point, so anchorPointIndices returns -1 for it. Resampling gives the new explicit start an origin with a=b=-1 and gives the midpoint an origin with a=-1. The resample tool passes these origins to per-point remapping, where the original path has no attribute at that index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: implicit-anchor sentinels are emitted as point indices
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
packages/geom/src/paths/pointWelder.ts
packages/geom/src/paths/poiseHandles.ts
packages/geom/src/paths/puckerBloatPath.ts
packages/geom/src/paths/reachPath.ts
packages/geom/src/paths/repeatAlongPath.ts
packages/geom/src/paths/resamplePath.ts
packages/geom/src/paths/roughenPath.ts
packages/geom/src/paths/samePolygon.ts
packages/geom/src/paths/schneiderFit.ts
packages/geom/src/paths/segmentLength.ts
packages/geom/src/paths/segmentType.ts
packages/geom/src/paths/simplifyAnchors.ts
packages/geom/src/paths/simplifyPath.ts
<!-- done: 9 findings, files read: 16 -->
