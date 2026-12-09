## Deleting a knot inserted near an endpoint fails to recover the original cubic
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split the cubic with controls (0,0), (0,100), (100,100), (100,0) at t=0.01 and delete the inserted anchor. The true split parameter lies outside the search interval [0.02,0.98], so the fit assigns both sets of samples the wrong parameters and changes the controls despite the documented split-and-delete recovery.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/spanFit.ts
- size: function
- cause: fixed interior search bounds
- confidence: sure

## A fractional saved Spiro anchor index throws during decoding
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)
- scenario: Decode a three-anchor open path with two kinds and at=[0,1.5]. The index passes the order and range checks and yields an undefined anchor, so reading a.x throws. An index that does not describe an anchor should return null.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/spiroPath.ts
- size: line
- cause: missing integer check
- confidence: sure

## A closed two-point Spiro contour loses its return segment in the solver
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Call solveSpiro with two distinct corners and closed=true. Only the first-to-second segment is returned, despite the contract specifying a last-to-first segment on closed inputs and excluding only inputs with fewer than two points.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/spiro.ts
- size: line
- cause: closure suppressed for two points
- confidence: sure

## A translated path can leave its implicit first endpoint behind
- where: packages/geom/src/paths/transform.ts:30 (translatePolygonCopy)
- scenario: Translate an origin-free command stream L(10,0) by (5,5). Its legal implicit start is (0,0), and the result runs from (0,0) to (15,5) instead of from (5,5) to (15,5). The affine entry point also maps only explicit coordinate pairs.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transform.ts, packages/geom/src/paths/transformPath.ts
- size: function
- cause: implicit initial pen excluded from transform
- confidence: sure

## Rotating a thin rectangle can collapse a dimension before the transform
- where: packages/geom/src/paths/transformPath.ts:39 (transformPath)
- scenario: Rotate a rect at x=8192.0001 with width=0.0001 and height=1 by 90 degrees about the origin. Both x coordinates round to 8192 when written to the intermediate Float32Array, so the rotated output loses the full 0.0001 height. The affine map should use the original double-precision corners.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: float32 conversion before affine mapping
- confidence: sure

## Splitting a large implicit subpath can exceed the engine's argument limit
- where: packages/geom/src/paths/splitSubpaths.ts:37 (placeSubpaths)
- scenario: Split a path containing M/L/Z followed directly by 100,000 L commands. Emitting the implicit second subpath spreads 200,000 coordinates into one Float32Array.of call, which can throw a RangeError on JavaScript engines with lower argument limits. Closure splitting reaches the same code.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/splitSubpaths.ts
- size: function
- cause: unbounded typed-array spread into call arguments
- confidence: sure

## Trimming a stroke deletes untouched move-only subpaths
- where: packages/geom/src/paths/snipPath.ts:103 (snipPathAt)
- scenario: Snip M0 0 L100 0 M200 200 with a cutter at x=50 and probe (25,0). The trailing move-only anchor disappears from the kept path because parseSubpaths omits it before reconstruction, despite the contract preserving other subpaths. The lone anchor is still an editable point in pathToAnchors.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/snipPath.ts
- size: function
- cause: rebuilding untouched subpaths from drawable segments only
- confidence: sure

## Spiro metadata shifts when a closed contour repeats its first point
- where: packages/geom/src/paths/spiroPath.ts:97 (spiroToPath)
- scenario: Write a closed contour with smooth points (0,0), (100,0), (100,100), (0,0), followed by another contour. The last-to-first segment has zero length, and the previous curved segment is emitted ending at the repeated start immediately before Z. pathToAnchors folds that endpoint into the first anchor, but at still indexes it and counts it toward the next contour's base. spiroContoursOf rejects the encoder's own result.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/spiroPath.ts
- size: function
- cause: metadata counts anchors before closing-curve folding
- confidence: sure

## Auto alignment can change the destination's nonzero fill
- where: packages/geom/src/paths/tweenPaths.ts:102 (matchContours)
- scenario: Tween between concentric square contours with nonzero fill. In A the outer contour is clockwise and the inner is counterclockwise, and in B both are clockwise with the same start vertices as A. Auto alignment flips B's inner square to get an exact anchor match with A and leaves B's outer square alone. The tween at 1 has a hole where B is filled.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/tweenPaths.ts
- size: design
- cause: independent contour reversal changes relative winding
- confidence: sure

## An unmatched open line grows from its first endpoint instead of its middle
- where: packages/geom/src/paths/tweenPaths.ts:84 (centroid)
- scenario: Tween an empty path into M0 0 L100 0. The synthesized starting contour collapses at (0,0), and halfway through the line runs from (0,0) to (50,0). The documented central collapse would start at (50,0) and give endpoints (25,0) and (75,0) at halfway.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/tweenPaths.ts
- size: function
- cause: anchor mean omits an open contour's terminal anchor
- confidence: sure

## A repeated endpoint prevents a visible stroke from growing
- where: packages/geom/src/paths/tugPathEnd.ts:144 (tailFrame)
- scenario: Tug the last end of M0 0 L100 0 L100 0 by +20 in tangent mode. pathToAnchors retains the repeated L endpoint, tailFrame reads only the zero-length final segment, and the tug returns false. The visible stroke approaches that endpoint horizontally and should extend to (120,0).
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/tugPathEnd.ts
- size: function
- cause: direction lookup stops at a degenerate tail segment
- confidence: sure

## A saved outgoing handle bends a tangent extension
- where: packages/geom/src/paths/tugPathEnd.ts:197 (appendPieces)
- scenario: Tug a two-anchor open AnchorSet whose last anchor is (100,0) with inHandle=(80,0) and outHandle=(100,60). The outgoing handle has no effect before the tug. The tangent extension appends an anchor at (120,0) and leaves that handle active on the new segment, so anchorsToPath emits a cubic that bulges upward instead of a straight extension.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/tugPathEnd.ts
- size: line
- cause: stale endpoint handle activated when appending a line
- confidence: sure

## Signed area can disagree with the world-space fill for an implicit start
- where: packages/geom/src/paths/winding.ts:38 (pathSignedArea)
- scenario: Use origin=(100,0) and local commands L(0,10) L(10,20) Z with no initial M. The world-coordinate contour reader parseSubpaths starts at (0,0) and its triangle has signed area +450. pathSignedArea starts at (0,0) in local space and reports -50. A consumer using area to orient that contour can reverse it the wrong way.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/winding.ts
- size: function
- cause: local coordinate walk and world coordinate walk disagree about the implicit pen
- confidence: sure

## Zigzag ridges bunch up on cubics with uneven parameter speed
- where: packages/geom/src/paths/zigzagPath.ts:51 (zigzagSamples)
- scenario: Zigzag M0 0 C0 0 0 0 100 0 with three ridges. The source is a straight horizontal run with x=100t³. Ridge x positions are 1.5625, 12.5 and 42.1875, despite the documented evenly spaced sampling calling for 25, 50 and 75.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/zigzagPath.ts, packages/geom/src/paths/contourSamples.ts
- size: function
- cause: equal parameter increments used as equal distances
- confidence: sure

## A Spiro point can acquire another contour's kind after an insertion
- where: packages/geom/src/paths/spiroPath.ts:160 (spiroContoursFromControl)
- scenario: Start with two open contours whose first points share (0,0), one corner and one smooth. Insert a point elsewhere in the first contour. The changed total count makes both shared endpoints look up the first kind in the global position map, so the untouched second contour's smooth point becomes a corner.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/spiroPath.ts
- size: function
- cause: coordinate-only matching across independent contours
- confidence: sure

## Tween start offsets are ignored when only the destination contour is closed
- where: packages/geom/src/paths/tweenPaths.ts:118 (matchContours)
- scenario: Tween an open polyline to a closed square with autoAlign=false and startOffset=1. The square's start is never turned, so intermediate anchors follow exactly the same tracks as with offset zero. The option promises to turn each closed contour of the second shape.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/tweenPaths.ts
- size: line
- cause: destination offset gated on both contours being closed
- confidence: sure

## Spiro conversion can silently exceed the requested error tolerance
- where: packages/geom/src/paths/spiroPath.ts:43 (cubicPieces)
- scenario: Convert an open three-point smooth curve through (0,0), (100,100), (200,0) with tolerance=1e-12. The nontrivial spirals have approximation error, and once the 16-piece limit is reached the routine returns its last candidate even if eulerCubicError still exceeds tolerance times length. A caller asking for a maximum deviation gets neither that guarantee nor an indication it was missed.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/spiroPath.ts
- size: function
- cause: subdivision cap silently overrides tolerance
- confidence: likely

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

<!-- done: 17 findings, files read: 12 -->
