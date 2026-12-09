## Snipping away the last stroke drops its open-fill setting
- where: packages/geom/src/paths/snipPath.ts:122 (withOthersAsHeld)
- scenario: Snip the entire open line of a polygon with an explicit openFill setting by touching it with a cutter at an endpoint. The empty remainder loses openFill even though it retains fillRule. Adding an open contour to that remainder can then use a different fill policy.
- evidence: read
- severity: low
- fix:
- size: line
- cause: metadata taken from an empty join
- confidence: sure

## Deleting a split anchor cannot restore a cubic with a stationary endpoint
- where: packages/geom/src/paths/spanFit.ts:55 (fitCubicThroughDeletion)
- scenario: Split the cubic with controls (0,0), (0,0), (10,10), (20,0) at t=0.5 and delete the split anchor. The first split span still has a coincident start control. startTangent substitutes its nonzero second control direction, and the least-squares solver forces a positive start handle length. The returned cubic therefore has a nonzero start derivative where the original had zero, despite the documented split undo.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/schneiderFit.ts
- size: function
- cause: positive handle floor applied to exact split recovery
- confidence: sure

## A two-point closed spiro has no solved closing segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Pass two distinct smooth points with closed=true. The solver returns one segment with open-end conditions and omits the segment back to the first point, contrary to its closed-curve contract. The path conversion closes with a straight Z edge that was never part of the solve.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closed solver disabled for two points
- confidence: sure

## A spiro endpoint can round onto the start and invalidate its own anchor map
- where: packages/geom/src/paths/spiroPath.ts:100 (contourAnchors)
- scenario: Encode a closed contour with corner points (1,0), (2,1) and a right point (1+2^-26,0). The middle-to-last segment is a cubic and the closing segment is straight. The pre-serialization equality check keeps the last point's own index, but Float32 serialization rounds it onto (1,0). pathToAnchors then folds that cubic endpoint into the first anchor, and spiroContoursOf rejects the out-of-range index from spiroToPath.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anchor mapping computed before coordinate rounding
- confidence: sure

## Splitting a path can return a subpath consisting only of an unmatched close
- where: packages/geom/src/paths/splitSubpaths.ts:47 (placeSubpaths)
- scenario: A supported raw command stream with Z followed by M and L has one open subpath. splitSubpaths returns two entries, the first containing only Z and no anchors. A Z-only stream likewise produces a phantom contour, while splitByClosure explicitly discards it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: command spans emitted without checking for a subpath
- confidence: sure

## A scale about zero can move a path's implicit start
- where: packages/geom/src/paths/transformPath.ts:82 (transformPolygon)
- scenario: Scale an origin-free polygon whose only command is L(10000,0) by two about (0,0). The transformed endpoint crosses the auto-origin threshold, so the code puts the origin at (20000,0). The implicit start also moves there and the line collapses to a point. It should still start at (0,0). fitPathToRect can trigger the same failure.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: auto-origin chosen when the implicit start maps to zero
- confidence: sure

## Rotating a small far-out rectangle can collapse its extent before rebasing
- where: packages/geom/src/paths/transformPath.ts:46 (transformPath)
- scenario: Rotate a rect at (2^54,2^54) with width and height 1 by an exact quarter turn using [0,1,-1,0,0,0]. Its separate dimensions are representable, but adding each transformed edge vector to the absolute corner in doubles rounds all four vertices onto the same point, before origin selection can preserve local offsets.
- evidence: read
- severity: low
- fix:
- size: function
- cause: local edge vectors added to absolute corner too early
- confidence: sure

## Curvature tug estimates lengths beyond its extension limit
- where: packages/geom/src/paths/tugPathEnd.ts:106 (lengthToward)
- scenario: Drag around a curved end through a full turn and continue another quarter turn. The previous drag distance unwraps the cursor angle to 5π/2, but tugPathEnd caps the drawn arc at 2π. The tip remains at the original anchor even though the same cursor location is reached at π/2 within the supported arc.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unwrapped angle chosen without respecting the drawable range
- confidence: sure

## Tween endpoints lose round-cap dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween a path containing M5 5 L5 5 with a round stroke cap. The cubic contour conversion uses keepDots=false, so the dot is absent even at t=0, where the tween promises the first shape. With other contours present, dropping the dot can also shift contour pairing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero-length strokes omitted during contour extraction
- confidence: sure

## A missing tween contour appears as a stroked dot at the empty endpoint
- where: packages/geom/src/paths/tweenPaths.ts:75 (prepareTween)
- scenario: Tween an empty path to M0 0 L100 0. At t=0 the synthetic contour serializes as M50 0 L50 0. A round-capped stroke paints a visible dot where the empty input paints nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapsed stand-in serialized at the absent endpoint
- confidence: sure

## Reversing a contour can replace its active corner spec with its closing twin's spec
- where: packages/geom/src/paths/winding.ts:135 (reversePath)
- scenario: Use a closed contour starting at A with a cubic out of A and a final explicit line back to A. Give the opening M a round radius 4 and the final L a round radius 1. Forward expansion prefers the first spec. Reversal makes the final segment a cubic ending at A, so both commands now map to one flat anchor and carryCorners overwrites radius 4 with radius 1, changing the outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both closing twins mapped to the same destination anchor
- confidence: sure

## Snipping one contour can collapse an untouched contour during the rejoin
- where: packages/geom/src/paths/snipPath.ts:122 (withOthersAsHeld)
- scenario: Use an origin-free compound path with lines near x=0 and x=10^9, including an untouched line from (0,20) to (1,20). Snip a different near-zero line. All the input coordinates are representable in the original buffer, but joinPaths rebases the remainder near x=5×10^8 and rounds the untouched line's two x offsets to the same Float32 value.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/pathOrigin.ts
- size: function
- cause: rejoin changes the coordinate frame of retained contours
- confidence: sure

## Nonuniform fitting misses the target bounds on a corner-cut diamond
- where: packages/geom/src/paths/transform.ts:65 (fitPathToRect)
- scenario: Give the vertices of a diamond matching small chamfer setbacks and request four times its drawn width with the same height. The source AABB is measured after the cuts, but the output shape is cut again with twice the setbacks on newly sloped edges. For example the horizontal inset on an originally 45-degree edge becomes 8r/√17 instead of the 4r/√2 the AABB map assumes, so its drawn width and height miss the target.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fit computes the affine from expanded bounds but applies it before corner expansion
- confidence: sure

## Fitting an origin-backed path can lose the target translation
- where: packages/geom/src/paths/transform.ts:69 (scalePolygon)
- scenario: Fit a rectangle-shaped polygon with origin (2^54,0) and local bounds [0,1] × [0,1] onto a unit rect at (1,0). The x-translation 1−2^54 rounds to −2^54. transformPath sets the new origin to zero, giving drawn x bounds [0,1] instead of [1,2], although both input offsets and target bounds are representable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: target translation cancelled in a world-space affine
- confidence: sure

## Repeated end anchors can exhaust the stack when reading the tug frame
- where: packages/geom/src/paths/tugPathEnd.ts:149 (tailFrame)
- scenario: Import an open polyline with a nonzero first edge followed by tens of thousands of identical endpoint vertices, then request its end frame or drag its last anchor. tailFrame recursively slices off one repeated vertex per call, copying a quadratic number of entries and eventually exhausting the stack instead of finding the first edge's heading.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive array slicing across degenerate spans
- confidence: sure

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts

<!-- done: 15 findings, files read: 12 -->
