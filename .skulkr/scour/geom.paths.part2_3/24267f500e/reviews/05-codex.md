## Snipping one subpath deletes unrelated move-only subpaths
- where: packages/geom/src/paths/snipPath.ts:100 (snipPathAt)
- scenario: Snip the right half of `M20 20 M0 0 L10 0` with a cutter through x=5 and a probe at (8,0). The result drops the independent anchor at (20,20). Untouched subpaths should survive. The rebuild starts from parseSubpaths, which only emits runs with segments.
- evidence: read
- severity: low
- fix: packages/geom/src/booleans/contours.ts, packages/geom/src/intersect/writeSubpaths.ts
- size: function
- cause: rebuilding untouched subpaths from segment-only runs
- confidence: sure

## Deleting a split near a cubic endpoint excludes the original split from the fit
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split a strongly curved cubic, such as (0,0), (0,100), (100,100), (100,0), at t=0.005 and delete the inserted anchor. The search assigns that junction at least 2% of the merged parameter interval, even though the exact zero-error fit is at 0.5%. The final local reparameterization starts from the biased fit, so the original controls are no longer recovered as documented.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed interior bounds on split search
- confidence: likely

## Closed two-point spiros omit the return segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Call solveSpiro with two distinct corner points and closed=true. The result contains only the outward segment despite the documented last-to-first segment for a closed curve. spiroToPath adds a straight closing edge independently, so the solver and path conversion disagree about the segment list.
- evidence: read
- severity: low
- fix:
- size: line
- cause: closed flag suppressed for two points
- confidence: sure

## Fractional anchor metadata throws during spiro reconstruction
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)
- scenario: Read a path with at least two anchors with two kinds and at=[0,0.5]. The fractional index passes the ordering and range comparisons, indexes an undefined array entry, and throws when reading x. Invalid anchor metadata should return null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing integer index validation
- confidence: sure

## A leading implicit subpath leaves splitSubpaths without its move command
- where: packages/geom/src/paths/splitSubpaths.ts:46 (placeSubpaths)
- scenario: Split `new PathBuilder().lineTo(10, 0).build()`. The segment walker marks command 0 as opening a subpath at (0,0), but the i > cmdStart guard prevents recording its pen. The result starts with L and has no source entry for the implied M that the API promises to add.
- evidence: read
- severity: low
- fix:
- size: function
- cause: implicit-start initialization is coupled to flushing a previous subpath
- confidence: sure

## Closure splitting turns an empty close command into a closed subpath
- where: packages/geom/src/paths/splitByClosure.ts:27 (splitByClosure)
- scenario: Split `new PathBuilder().close().build()`. With no open subpath to close, the Z has no contour, but it becomes a closed result with a lone Z. The closed side should be null when there is no closed subpath.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/splitSubpaths.ts
- size: function
- cause: classifying slices by final command alone
- confidence: sure

## Translating an origin-free path leaves its implicit first point behind
- where: packages/geom/src/paths/transform.ts:36 (translatePolygonCopy)
- scenario: Translate `new PathBuilder().lineTo(10, 0).build()` by (5,3). It changes the explicit endpoint to (15,3), but the implicit first point remains at (0,0). The result should run from (5,3) to (15,3).
- evidence: read
- severity: low
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: mapping explicit coordinates only
- confidence: sure

## An affine translation misses the implicit first point of a polygon
- where: packages/geom/src/paths/transformPath.ts:61 (transformPolygon)
- scenario: Apply [2,0,0,2,5,3] to a polygon beginning with L10 0 and no origin. The resulting segment runs from (0,0) to (25,3) instead of from (5,3) to (25,3). fitPathToRect can reach the same code when fitting this path to an offset target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: implicit start omitted from the affine map
- confidence: sure

## Rotating a far-out rect overrides autoOrigin false
- where: packages/geom/src/paths/transformPath.ts:39 (transformPath)
- scenario: Rotate a rect at (1000000000,1) with [0,1,-1,0,0,0] and {autoOrigin:false}. Rect promotion picks an origin before the options are read, then the existing-origin branch retains it. A promoted rect should honor the option just as an origin-free polygon does.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selecting an origin on the intermediate polygon
- confidence: sure

## Tugging can reactivate an unused endpoint handle on a straight extension
- where: packages/geom/src/paths/tugPathEnd.ts:199 (appendPieces)
- scenario: Give an open path a curved final segment and a last anchor with an outHandle left over from opening a closed contour at that anchor. Before tugging the handle is unused. A positive tangent tug appends a line piece but leaves the outHandle on its start, so anchorsToPath serializes that extension as a cubic using the stale handle. The extension should remain straight.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: line append keeps the previous endpoint's dormant handle
- confidence: sure

## Auto-alignment fills a nonzero hole at the tween's final frame
- where: packages/geom/src/paths/tweenPaths.ts:108 (matchContours)
- scenario: Tween two nonzero paths with the same nested squares. In A both contours wind clockwise. In B the inner square winds counterclockwise and cuts a hole. Auto-alignment reverses just B's inner square because that gives zero correspondence error. at(1) uses B's nonzero rule with two clockwise rings, so the hole is filled and the final frame differs from B.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reversal selected per contour independently of compound fill
- confidence: sure

## startOffset is ignored when a closed destination is paired with an open source
- where: packages/geom/src/paths/tweenPaths.ts:118 (matchContours)
- scenario: Tween an open polyline to the closed square M0 0 L10 0 L10 10 L0 10 Z with {autoAlign:false,startOffset:1}. B still starts at (0,0) at t=1 because the source is open. The option says to turn the second path's closed contour by one anchor, so its start should be (10,0).
- evidence: read
- severity: medium
- fix:
- size: line
- cause: offset gated on both contours being closed
- confidence: sure

## Default tween alignment does quadratic work on large closed outlines
- where: packages/geom/src/paths/tweenPaths.ts:109 (matchContours)
- scenario: Call prepareTween on a rectangle and a 20,000-vertex closed outline, using defaults. It tries 40,000 candidate starts and directions, rotating and scoring two 20,000-segment arrays for every candidate. One synchronous setup step walks roughly 800 million matched anchors and copies roughly as many segment references, stalling an interactive caller on a valid dense import.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: full rotation and correspondence scan for every candidate
- confidence: sure

## Reversing an explicitly closed ring can remove its rounded start corner
- where: packages/geom/src/paths/winding.ts:121 (reversePath)
- scenario: Reverse M0 0 L10 0 L10 10 L0 10 L0 0 Z with a radius on its first anchor. Before reversal the corner decoder folds the duplicated closing point for rendering and the first corner rounds normally. Reversal writes the duplicate point as the first L after M, introducing a zero-length edge. The decoder no longer folds it, and corner expansion cannot find a tangent across that edge, so the reversed start loses its rounding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit closing line and zero-length Z edge are reversed as separate seam edges
- confidence: sure

## Zigzagging a mixed path discards its isolated anchors
- where: packages/geom/src/paths/zigzagPath.ts:32 (zigzagPath)
- scenario: Zigzag M20 20 M0 0 L10 0 with size=1. The isolated anchor at (20,20) never reaches the normal fallback because pathToCubicContours drops segmentless contours. The function promises to push anchors and already has a zero-normal fallback for points without a direction, which would leave this anchor in place.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/cubicContours.ts
- size: function
- cause: segment-only conversion discards move-only contours
- confidence: sure

## Tight spiro approximation tolerances are silently exceeded
- where: packages/geom/src/paths/spiroPath.ts:54 (cubicPieces)
- scenario: Convert a closed square of smooth spiro points with tolerance=1e-12. Each arc has nonzero approximation error even when split into 16 cubics. The loop returns the last approximation even when its own error check rejected every piece count. The option describes a maximum error, so a caller needs either an approximation that meets it or an explicit failure.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unconditional return after subdivision cap
- confidence: likely

## A closed spiro with a repeated endpoint cannot round-trip its anchor mapping
- where: packages/geom/src/paths/spiroPath.ts:91 (spiroToPath)
- scenario: Convert a closed contour of corner points (0,0), (10,0), (0,10), (0,0). The final equal-point closing segment gets no handles, but the cubic entering the last point ends at the start coordinate immediately before Z. pathToAnchors folds that cubic endpoint into the first anchor. The emitted at entry for the last point now lies beyond the decoded contour, so spiroContoursOf rejects metadata emitted by spiroToPath itself.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anchor mapping counted before the closing endpoint is folded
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

<!-- done: 17 findings, files read: 12 -->
