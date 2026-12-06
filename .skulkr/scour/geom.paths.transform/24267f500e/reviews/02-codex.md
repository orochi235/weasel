## Deleting an anchor split near either end cannot recover the original cubic
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split a nondegenerate curved cubic at t=0.01 and delete the inserted anchor. The fit only considers split parameters from 0.02 through 0.98. For a cubic with independent endpoint tangent directions, fitting its original controls at any of those parameters has a nonzero residual and the least-squares controls shift, contrary to the documented split/delete round trip.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded split search bounds
- confidence: sure

## Fractional spiro anchor indices throw during metadata decoding
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)
- scenario: Decode a path with three anchors, two kinds and at=[0, 1.5]. The second index passes the order and range checks, then indexing the anchor array yields undefined and reading a.x throws. Invalid anchor metadata should return null.
- evidence: read
- severity: low
- size: line
- cause: missing integer index validation
- confidence: sure

## A closed two-point spiro has no solved return segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Solve two distinct points with closed=true, choosing left for the first point and right for the second. The return edge is explicitly required to be straight by point kind, but only the forward segment is returned. The documented closed result includes the last-to-first segment.
- evidence: read
- severity: low
- size: function
- cause: closed flag suppressed for two points
- confidence: sure

## Snipping one subpath discards unrelated move-only subpaths
- where: packages/geom/src/paths/snipPath.ts:64 (snipPathAt)
- scenario: In M0 0 L100 0 M200 200, cut the line with a vertical cutter at x=50 and probe at (25,0). The retained line is written back, but the unrelated anchor at (200,200) disappears because parseSubpaths omits all runs without segments. The documented operation leaves the other subpaths as they were.
- evidence: read
- severity: low
- size: function
- cause: reconstructing untouched subpaths from stroke segments
- confidence: sure

## Splitting a path leaves its first implicit start unmaterialized
- where: packages/geom/src/paths/splitSubpaths.ts:46 (placeSubpaths)
- scenario: Split a raw command stream L10 10 M20 20 L30 30. The walk flags the first L as opening a subpath at (0,0), but the split guard skips index zero and returns a first part beginning with L. It should prepend M0 0 and record -1 as that anchor's source, as it does for an implicit start after Z.
- evidence: read
- severity: low
- size: line
- cause: implicit start capture shares the previous-subpath emission guard
- confidence: sure

## Splitting a rebased implicit subpath changes its start point
- where: packages/geom/src/paths/splitSubpaths.ts:50 (placeSubpaths)
- scenario: Split a polygon with origin (100,100) whose commands are L10 0 Z L20 0 in stored offsets. The closing edge returns to the implied world (0,0), as the world-coordinate walk in pathToAnchors does. The split writes M0 0 in local coordinates before the second L, retaining the origin and moving that start to (100,100).
- evidence: read
- severity: low
- size: function
- cause: local pen position used for an implicit world-zero start
- confidence: sure

## Translating a polygon leaves its implicit start behind
- where: packages/geom/src/paths/transform.ts:36 (translatePolygonCopy)
- scenario: Translate an origin-free command stream L10 0 by (5,5). The new line runs from (0,0) to (15,5) because only the explicitly stored endpoint is translated. It should run from (5,5) to (15,5). The affine entry point has the same problem, including for rebased paths read by pathToAnchors.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: transforms map coordinates without materializing the implicit pen
- confidence: sure

## Promoting a rectangle before applying the affine rounds away recoverable geometry
- where: packages/geom/src/paths/transformPath.ts:39 (transformPath)
- scenario: Shear a rect with x=8192.0001, y=0 and width=height=1 using [1,0,1,1,-8192,0]. The bottom-left x should land near 0.0001, which the result buffer can represent, but the intermediate PathBuilder keeps the original corners origin-free and rounds 8192.0001 to 8192 before applying the affine.
- evidence: read
- severity: low
- size: function
- cause: intermediate float32 rectangle before mapping its double coordinates
- confidence: sure

## Tween auto-alignment can fill a target's hole at its final frame
- where: packages/geom/src/paths/tweenPaths.ts:108 (matchContours)
- scenario: Tween two nested rectangles drawn in the same direction into the same pair with the inner rectangle reversed to make a nonzero hole. Auto-alignment reverses the target's inner contour back because that gives zero correspondence error, and at(1) writes the two same-direction contours. The final frame fills the target's hole instead of matching the target.
- evidence: read
- severity: medium
- size: function
- cause: independent contour reversal ignores winding in compound fills
- confidence: sure

## Winding operations treat a rebased implicit start as the stored origin
- where: packages/geom/src/paths/winding.ts:50 (pathSignedArea), packages/geom/src/paths/winding.ts:143 (reversePath)
- scenario: A polygon with origin (100,100) and stored commands L10 0 L0 10 Z encloses a triangle whose vertices are (0,0), (110,100) and (100,110), as decoded by pathToAnchors. Its signed area is 1050, but the local-coordinate walk returns 50. reversePath likewise writes an explicit M at local zero and reverses a different triangle.
- evidence: read
- severity: low
- size: function
- cause: local coordinate walk treats the implicit world pen as a stored offset
- confidence: sure

## A closed spiro that repeats its first point cannot decode its own metadata
- where: packages/geom/src/paths/spiroPath.ts:64 (contourAnchors)
- scenario: Encode a closed contour with corner points (0,0), (100,0), (0,0). The two nonzero segments serialize as cubics. The final point receives a distinct index, but pathToAnchors folds that final cubic endpoint onto the first anchor because their coordinates coincide. spiroContoursOf then rejects the out-of-range index produced by spiroToPath.
- evidence: read
- severity: medium
- size: function
- cause: indices counted before the decoder folds a coincident closing anchor
- confidence: sure

## Spiro conversion silently exceeds a caller's requested tolerance
- where: packages/geom/src/paths/spiroPath.ts:54 (cubicPieces)
- scenario: Convert a bent three-point smooth contour such as (0,0), (50,50), (100,0) with a very small positive tolerance. When the sampled error still exceeds tolerance at 16 pieces, the routine returns those rejected pieces anyway. The option describes a maximum deviation, with no error or indication that the requested tolerance was missed.
- evidence: read
- severity: low
- size: function
- cause: subdivision cap returns the last failed approximation
- confidence: likely

## An unmatched open line grows from its first anchor instead of its middle
- where: packages/geom/src/paths/tweenPaths.ts:76 (collapsed)
- scenario: Tween an empty polygon to an open line from (0,0) to (100,0). The collapsed contour starts at (0,0) and the first endpoint stays there throughout the tween. The documented collapse at its own middle should use (50,0), so both endpoints move outward.
- evidence: read
- severity: medium
- size: line
- cause: mean skips the terminal anchor on open contours
- confidence: sure

## Zigzag deletes standalone anchors in a compound path
- where: packages/geom/src/paths/zigzagPath.ts:32 (zigzagPath)
- scenario: Zigzag M0 0 L100 0 M200 200 with nonzero size. The isolated anchor has no tangent or segment, and pathToCubicContours drops it before displacement. The operation promises to include the path's anchors, and there is no normal by which to move that lone anchor away from (200,200).
- evidence: read
- severity: low
- size: function
- cause: segment-only representation discards contours with no segments
- confidence: sure

## Implicit subpath splitting throws on long imported contours
- where: packages/geom/src/paths/splitSubpaths.ts:37 (placeSubpaths)
- scenario: Pass splitSubpaths or splitByClosure a raw polygon with an ordinary closed run followed by an implicit open run of 200,000 line commands. Adding the implied M spreads all 400,000 coordinate values as one constructor call, exceeding the engine's argument limit. The typed array itself fits in memory and the preceding walk accepts the stream.
- evidence: read
- severity: low
- size: function
- cause: unbounded array spread into a function call
- confidence: sure

## Zigzag ridges bunch up on unevenly parameterized curves
- where: packages/geom/src/paths/zigzagPath.ts:51 (zigzagSamples)
- scenario: Apply three ridges to M0 0 C0 0 0 0 100 0. The outline is a horizontal line, but the added points have x coordinates about 1.56, 12.5 and 42.19. The documented equal spacing along the segment calls for x coordinates 25, 50 and 75.
- evidence: read
- severity: medium
- size: function
- cause: samples spaced by Bézier parameter instead of distance
- confidence: sure

## Editing one spiro contour can overwrite kinds at a shared point on other contours
- where: packages/geom/src/paths/spiroPath.ts:162 (spiroContoursFromControl)
- scenario: Two contours have a point at (0,0), one corner and one smooth. Insert an anchor at a different location so the total count changes. Both existing shared points now take the first kind stored at (0,0), changing the unchanged smooth point to corner.
- evidence: read
- severity: medium
- size: function
- cause: position-only map loses distinct points at the same coordinate
- confidence: sure

## Resolving a stale open-end reference can select an anchor on a closed subpath
- where: packages/geom/src/paths/tugPathEnd.ts:52 (pathEndAnchorIndex)
- scenario: Save the last end of an open triangle and then close that subpath. Resolving the saved end against the new set still returns the last anchor's index although the end no longer exists. pathEndFrame and tugPathEnd reject the same reference.
- evidence: read
- severity: low
- size: line
- cause: lookup checks array bounds but skips open-end validation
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

<!-- done: 18 findings, files read: 12 -->
