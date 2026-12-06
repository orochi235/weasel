## Snipping one stroke drops unrelated move-only subpaths
- where: packages/geom/src/paths/snipPath.ts:64 (snipPathAt)
- scenario: Snip the portion of `M0 0 L10 0 M20 20` before a cutter at x=5. The unrelated anchor at (20,20) vanishes from the edited path because the segment parser omits runs without edges and the result is rebuilt entirely from those runs. The function promises to leave other subpaths as they were.
- evidence: read
- severity: low
- fix:
- size: function
- cause: loss of empty runs during segment round-trip
- confidence: sure

## Deleting an anchor near a cubic endpoint cannot recover the original split cubic
- where: packages/geom/src/paths/spanFit.ts:36 (fitCubicThroughDeletion)
- scenario: Split the cubic with controls (0,0), (0,100), (100,100), (100,0) at t=0.01, then delete the inserted point. The fitting search excludes the true split parameter by restricting it to [0.02,0.98]. The original controls give zero error at the true parameter, but do not minimize the fitting objective at the allowed parameters. The documented split-then-delete round trip changes the curve.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: truncated split-parameter search
- confidence: sure

## Closing a two-point spiro omits the return segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Call solveSpiro with two distinct points and closed=true. The result has only the forward segment, although the public contract promises a last-to-first segment for closed curves. A caller iterating the returned segments to draw the spline never traverses the return.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closed flag suppressed for two points
- confidence: sure

## A fractional spiro anchor index throws instead of rejecting the mapping
- where: packages/geom/src/paths/spiroPath.ts:124 (spiroContoursOf)
- scenario: Read a path containing one two-anchor subpath with kinds ['smooth','corner'] and at=[0,0.5]. The fractional index passes the range and ordering checks, then indexing the anchor array gives undefined and accessing its x throws. Invalid anchor mappings should return null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing integer index check
- confidence: sure

## Repeating the start as a closed spiro's last point invalidates its own anchor map
- where: packages/geom/src/paths/spiroPath.ts:99 (spiroToPath)
- scenario: Close a contour of corner points (0,0), (10,0), (10,10), (0,0). The written map includes the last point's anchor index. The last incoming cubic ends at the first anchor, so pathToAnchors folds that endpoint into the start when reading the closing Z. Passing the generated map and original kinds to spiroContoursOf returns null because the final index no longer exists.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor map built before closing anchors are folded
- confidence: sure

## Splitting a path that starts with a drawing command omits the promised initial move
- where: packages/geom/src/paths/splitSubpaths.ts:46 (placeSubpaths)
- scenario: Pass a polygon command stream L10 0 L10 10 Z, which the command walker accepts as starting implicitly at (0,0). At index zero it reports opens=true, but the i > cmdStart guard also skips setting pen. The first split result starts with L and its source map lacks the synthetic M entry documented for this case.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial implicit start handled only at later split boundaries
- confidence: sure

## Splitting a long contour after a close can exceed the engine's argument limit
- where: packages/geom/src/paths/splitSubpaths.ts:37 (placeSubpaths)
- scenario: Split an imported path with M/L/Z followed by a dense contour of 100,000 line commands without a new M. Prepending the implicit M spreads 200,000 coordinates into one Float32Array.of call, exceeding common JavaScript engines' argument limits and throwing RangeError. The same contour with an explicit M uses slices and does not make that call.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded array spread into a function call
- confidence: sure

## Rotating or shearing a rect can lose dimensions before applying the transform
- where: packages/geom/src/paths/transformPath.ts:37 (transformPath)
- scenario: Transform a rect at (10000,0) with width 0.0001 and height 1 by [0,1000,-1,0,0,-10000000]. The two input x coordinates round to the same Float32 value when the intermediate polygon is built, so its transformed height is zero. Applying the matrix to the original rect corners would give a height of about 0.1, which the output can represent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rect corners quantized before applying the affine map
- confidence: sure

## A tangent extension can turn into a hooked cubic by reusing an unused endpoint handle
- where: packages/geom/src/paths/tugPathEnd.ts:197 (appendPieces)
- scenario: Tug the end of the cubic (0,0), (0,10), (10,10), (10,0) by 10 in tangent mode after the end anchor has been given an outgoing handle at (20,0). That handle is unused while the path ends there. The tug appends a line piece to (10,-10), but leaves the handle on the old end, so anchorsToPath serializes the extension as a cubic that initially travels right instead of straight down.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: line extension leaves an unused outgoing handle active
- confidence: sure

## A contour with no counterpart grows from the wrong center when it is open
- where: packages/geom/src/paths/tweenPaths.ts:84 (centroid)
- scenario: Tween an empty path into M0 0 L100 0. The new contour starts collapsed at (0,0) and its left endpoint stays fixed as it grows. A contour with no counterpart is meant to expand from its own middle, here (50,0). The centroid includes segment starts and omits the final anchor of an open contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open terminal anchor excluded from the centroid
- confidence: sure

## The tween ignores startOffset on a closed target paired with an open source
- where: packages/geom/src/paths/tweenPaths.ts:118 (matchContours)
- scenario: Tween an open three-segment polyline into a triangle with autoAlign=false and startOffset=1. The triangle still starts at its original first anchor and the tween matches the same vertices as startOffset=0. The option promises to advance the second shape's start around a closed contour, but the guard requires the first shape to be closed too.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: target rotation gated on both contours being closed
- confidence: sure

## Reversing an explicitly closed polygon loses a corner spec on its closing anchor
- where: packages/geom/src/paths/winding.ts:123 (reversePath)
- scenario: Use M0 0 L10 0 L10 10 L0 0 Z with a bevel spec only on the final L anchor. The corner resolver draws that spec at the seam via its twin-anchor fallback. Reversal uses the starting M as the source for its new M and never references the original final L as an anchor source. The bevel vanishes and the reversed path encloses a different region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicit closing-line endpoint omitted from corner remapping
- confidence: sure

## Zigzag drops isolated anchors when it rewrites a compound path
- where: packages/geom/src/paths/zigzagPath.ts:32 (zigzagPath)
- scenario: Zigzag M0 0 L100 0 M200 30 with size=5. The line is changed, and the second subpath's anchor disappears entirely. The effect promises to push all anchors and keeps a zero normal when it has no direction at the start of a contour, so an isolated anchor should survive at (200,30).
- evidence: read
- severity: low
- fix:
- size: function
- cause: segment conversion discards move-only contours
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

<!-- done: 13 findings, files read: 12 -->
