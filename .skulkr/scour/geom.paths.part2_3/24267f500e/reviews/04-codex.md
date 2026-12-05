## Closed two-point Spiro curves omit the return segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Solve two distinct smooth points with closed=true. The solver returns only the outgoing segment despite its closed-curve contract. spiroToPath still closes the result, so its return edge comes from generic path closure and has no solved Spiro tangents.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the solver treats two-point closed contours as open
- confidence: sure

## Fractional Spiro anchor indices throw during metadata decoding
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)
- scenario: Read a two-anchor path with two kinds and at=[0,0.5]. The fractional index passes the ordering and bounds checks, then reading a.x throws. Invalid anchor mappings are documented to return null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no integer check before indexing
- confidence: sure

## Spiro path conversion silently exceeds its requested tolerance
- where: packages/geom/src/paths/spiroPath.ts:43 (cubicPieces)
- scenario: Convert a curved contour with a tolerance tighter than the sampled error after sixteen pieces. The last iteration sets fits=false but still returns those pieces as if the tolerance had been met. For a concrete boundary, tolerance=0 on a nonconstant-curvature spiral cannot be met by these cubic approximations.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subdivision cap returns a failed approximation without signaling it
- confidence: sure

## Deleting an anchor inserted near the end of a cubic cannot restore the original fit
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split a curved cubic at t=0.01 and immediately delete the inserted anchor. The original cubic gives zero fitting error at the true split parameter, but the search only tests parameters from 0.02 to 0.98, excluding that exact solution despite the promised restoration. The final fit refines sample parameters only a finite number of times and does not recover the original split analytically.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed bounds on the split parameter
- confidence: likely

## Snipping one stroke deletes unrelated move-only subpaths
- where: packages/geom/src/paths/snipPath.ts:65 (snipPathAt)
- scenario: Snip near (2,0) in M0 0 L10 0 M20 20 with a vertical cutter through x=5. The remaining stroke starts at (5,0), but its untouched M20 20 anchor disappears because parseSubpaths only supplies subpaths with segments. The operation promises to leave other subpaths as they were.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the entire result is rebuilt from segment-only contours
- confidence: sure

## Splitting skips the explicit move for a path that starts with a drawing command
- where: packages/geom/src/paths/splitSubpaths.ts:45 (placeSubpaths)
- scenario: Split a polygon command buffer containing a single L to (10,0). The walker signals that this command opens an implicit subpath at (0,0), but i=0 equals cmdStart, so the output still starts with L and its source mapping lacks the promised -1 entry for the inserted M.
- evidence: read
- severity: low
- fix:
- size: line
- cause: implicit pen initialization is coupled to emitting a previous slice
- confidence: sure

## Splitting a long implicit subpath can throw
- where: packages/geom/src/paths/splitSubpaths.ts:37 (placeSubpaths)
- scenario: Split a path with an explicit closed contour followed by 100,000 L commands without an intervening M. The new subpath needs a prepended M, and the function passes its 200,000 coordinate elements as individual arguments to Float32Array.of. Engines with a lower argument limit throw instead of returning the subpath. splitByClosure follows the same path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded typed-array spread into a function call
- confidence: sure

## Translation leaves the first implicit point at the old origin
- where: packages/geom/src/paths/transform.ts:35 (translatePolygonCopy)
- scenario: Translate an origin-free polygon containing a single L to (10,0) by (5,3). The result draws from (0,0) to (15,3) instead of from (5,3) to (15,3). The translation API's coordinate-buffer path, and likewise affine transforms, rewrite only explicit coordinates.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: coordinate-only transforms omit the initial implicit pen
- confidence: sure

## A rotated rect loses coordinate precision before the matrix is applied
- where: packages/geom/src/paths/transformPath.ts:41 (transformPath)
- scenario: Transform a unit rect at (10000.0001,0) by [0,1000,-1000,0,0,-10000000]. Its first corner should land near (0,0.1), but the intermediate PathBuilder rounds the source x coordinate to 10000 in float32 before the matrix is applied. The output starts at (0,0).
- evidence: read
- severity: low
- fix:
- size: function
- cause: rect promotion quantizes source coordinates before mapping
- confidence: sure

## A closed Spiro contour ending at its first point fails to round-trip
- where: packages/geom/src/paths/spiroPath.ts:96 (spiroToPath)
- scenario: Write a closed contour with points (0,0), (10,0), (10,10), (0,0), all smooth. The final edge from (0,0) back to (0,0) is classified as straight and has no handles, while the preceding curve ends exactly on the opening point. pathToAnchors folds that curve's endpoint into the opening anchor at Z, so the final at index written by spiroToPath is out of range and spiroContoursOf returns null on its own output.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: metadata indexes the pre-serialization anchors without accounting for closure folding
- confidence: sure

## A stale open-end reference can resolve to an anchor on a closed contour
- where: packages/geom/src/paths/tugPathEnd.ts:50 (pathEndAnchorIndex)
- scenario: Obtain the last endpoint of an open three-anchor subpath using openEndAt, then close that subpath and reuse the reference. pathEndFrame returns null and tugPathEnd refuses the edit, but pathEndAnchorIndex still tells a caller to use the last anchor despite its -1 contract when the end is absent. The same disagreement occurs if the subpath shrinks to one anchor.
- evidence: read
- severity: low
- fix:
- size: line
- cause: endpoint index lookup omits the closure and minimum-length checks
- confidence: sure

## A duplicate endpoint prevents tugging a stroke with a usable heading
- where: packages/geom/src/paths/tugPathEnd.ts:144 (tailFrame)
- scenario: Tug the last anchor of the line M0 0 L10 0 L10 0 in tangent mode. The frame considers only the final zero-length segment and returns null, so the tug does nothing even though the stroke arrives at its endpoint heading right along the preceding segment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame lookup does not skip zero-length terminal segments
- confidence: sure

## Tween auto-alignment can change the destination's nonzero fill
- where: packages/geom/src/paths/tweenPaths.ts:108 (matchContours)
- scenario: Use two concentric square contours with opposing directions as a, and the same coordinates with only the outer direction reversed as b. The source has a hole and the destination fills its center. Default alignment reverses b's outer contour back to match a while leaving the inner contour alone, so at(1) still has a hole despite the destination's nonzero fill rule.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent contour direction choices can change relative winding
- confidence: sure

## Unmatched open tween contours collapse off their midpoint
- where: packages/geom/src/paths/tweenPaths.ts:76 (collapsed)
- scenario: Tween from an empty path to M0 0 L10 0. The new contour grows entirely to the right from (0,0), whereas the documented collapse point is its own middle, (5,0). centroid sums only segment starts and omits the last anchor of every open contour.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the centroid treats an open contour's segment starts as its full anchor list
- confidence: sure

## Zigzag ridges are unevenly spaced on nonuniform cubics
- where: packages/geom/src/paths/zigzagPath.ts:51 (zigzagSamples)
- scenario: Zigzag M0 0 C0 0 0 0 100 0 with ridges=1. The curve lies on a straight 100-unit line, but its only ridge is placed at x=12.5 because it samples t=0.5. The promised even spacing puts that ridge at x=50. The odd-count closure branch uses the same parameter spacing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampling by parameter instead of distance along the segment
- confidence: sure

## Signed area disagrees with the decoded geometry of an implicit-start path with an origin
- where: packages/geom/src/paths/winding.ts:38 (pathSignedArea)
- scenario: Give a polygon origin (100,100), commands L,L,Z, and offset pairs (10,0),(10,10). pathToAnchors and pathToCubicContours open this contour at world (0,0) and reach (110,100) and (110,110), a triangle of signed area 550. pathSignedArea walks the raw offsets with an implicit start at offset (0,0) and returns 50. reversePath also writes that offset start back as an explicit point, which moves it to world (100,100) for those readers.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchors.ts, packages/geom/src/paths/cubicContours.ts, packages/geom/src/booleans/contours.ts, packages/geom/src/commands.ts
- size: design
- cause: path walkers disagree on the coordinate space of the initial implicit pen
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

<!-- done: 16 findings, files read: 12 -->
