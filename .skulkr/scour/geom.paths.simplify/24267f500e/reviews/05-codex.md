## Joining paths can attach an implicit-start part to the preceding part
- where: packages/geom/src/paths/pathOrigin.ts:109 (joinPaths)
- scenario: Join `M10 10 L20 10` with a polygon containing just `L5 5` at origin `(0,0)`. Concatenation draws the second line from `(20,10)` instead of starting a separate subpath at `(0,0)`.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: part boundaries are copied without materializing implicit moves
- confidence: sure

## Reach skips nearby strokes at large translated coordinates
- where: packages/geom/src/paths/reachPath.ts:101 (reachToMeet)
- scenario: Extend the straight end of `M999990 0 L1000000 0` toward a vertical stroke at x=1000000.5. The intersection is 0.5 units away, but is filtered out by the 1-unit touching threshold even when the polygon stores rebased coordinates. Translating both paths to near zero makes the same intersection succeed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: touching threshold scales with absolute position instead of stored-coordinate precision
- confidence: sure

## Spacing mode can allocate more than 10,000 resampled anchors
- where: packages/geom/src/paths/resamplePath.ts:106 (allocate)
- scenario: Resample an open line of length 10,000 at spacing 1. The cap check accepts 10,000 pieces and appendSpan emits an anchor for each plus the first endpoint, producing 10,001 even though the fit needs no subdivisions.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: spacing cap counts pieces instead of anchors
- confidence: sure

## SVG export disagrees with geometry readers on a leading close
- where: packages/geom/src/paths/pathToD.ts:26 (pathToD)
- scenario: Export a rebased polygon with commands `Z L` and a stored line endpoint `(10,0)`, at origin `(5,7)`. The exporter inserts `M5 7` before the leading `Z`, introducing a closed subpath where `pathToAnchors` finds only one open subpath. Parsing the export materializes both the spurious closed subpath and the open line.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: implicit SVG moveto inserted before a close with no open subpath
- confidence: sure

## Reversing a closed single-cubic loop leaves its direction unchanged
- where: packages/geom/src/paths/pathStructure.ts:43 (reverseSubpaths)
- scenario: Decode `M0 0 C10 0 0 10 0 0 Z`. The closing curve folds to one anchor carrying both handles. Reverse skips the subpath and returns false even though swapping its handles would reverse a nonzero-length loop.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: anchor count used as a proxy for segment count
- confidence: sure

## Selecting a single-anchor closed loop returns a segment conversion cannot resolve
- where: packages/geom/src/paths/segmentType.ts:39 (segmentsBetweenAnchors)
- scenario: Select anchor 0 of `M0 0 C10 0 0 10 0 0 Z`. The selection returns `(0,0)` but `isSegmentStraight` returns null and conversion to a line returns false. The folded one-anchor cubic is present in the serialized path and can be replaced with a straight close.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: selection and segment resolution disagree on folded closing curves
- confidence: sure

## Handle equalization uses a corner behind the handle tips
- where: packages/geom/src/paths/poiseHandles.ts:142 (equalizeSegmentHandles)
- scenario: Take anchors `(0,0)` and `(6,4)` with handle tips `(0,8)` and `(-12,4)`. Their rays cross at `(0,4)`, behind both tips. The documented mean-length fallback would set both lengths to 13. The code treats the crossing as ahead and sets lengths to 10 and 15.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: crossing tested against anchor positions instead of tip positions
- confidence: sure

## Pucker and bloat introduce a long stray segment on rebased implicit starts
- where: packages/geom/src/paths/puckerBloatPath.ts:33 (puckerBloatPath)
- scenario: Bloat a polygon at origin `(1000000,0)` whose only command is `L` with stored endpoint `(10,0)`. Its bounds measure a ten-unit line starting at the origin, but cubic contour conversion starts it at world zero, so even a small amount preserves an unwanted span of hundreds of thousands of units.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cubicContours.ts
- size: function
- cause: contour reader walks world coordinates with an unshifted initial pen
- confidence: sure

## Repeating with a fine positive spacing can throw before placing copies
- where: packages/geom/src/paths/repeatAlongPath.ts:59 (stationsAlongPath)
- scenario: Request stations along a 100-unit line at spacing 1e-8 without a count. The layout computes about 10 billion stations, and constructing the array throws RangeError before any placement. The same input class with smaller counts can exhaust memory.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unbounded derived copy count
- confidence: sure

## Resampling can erase every tooth of a zigzag outside the tolerance
- where: packages/geom/src/paths/resamplePath.ts:155 (fitPiece)
- scenario: Build a polyline through `(i, i % 2)` for i=0 through 32 and resample with count 2, keepCorners false and tolerance 0.1. The 17 equally spaced probes land on the even-indexed anchors, all at y=0. The function accepts a straight line even though every tooth is one unit away.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: fixed arc-length probes can miss whole source segments and vertices
- confidence: sure

## Roughening a rebased implicit start samples a different line from the one drawn
- where: packages/geom/src/paths/roughenPath.ts:49 (roughenPath)
- scenario: Roughen a polygon at origin `(1000000,0)` whose only command is `L` with stored endpoint `(10,0)`, with size 1. The initial point and intermediate samples come from a line starting at world zero. The result extends far beyond the stated one-unit jitter around the actual ten-unit line.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cubicContours.ts
- size: function
- cause: contour reader walks world coordinates with an unshifted initial pen
- confidence: sure

## Reversed arc-length bounds give incompatible answers for lines and curves
- where: packages/geom/src/paths/segmentLength.ts:131 (segmentLength)
- scenario: Call with a=1 and b=0 on `[0,0,10,0]` and on the equivalent quadratic `[0,0,5,0,10,0]`. The same interval gives -10 for the line and 0 for the quadratic because every reversed panel is discarded. The two encodings should agree.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: inconsistent interval handling in the line and quadrature branches
- confidence: sure

## Selective simplification moves the seam when the original start survives
- where: packages/geom/src/paths/simplifyAnchors.ts:54 (simplifyAnchorsAt)
- scenario: Use the closed polyline `(0,0) (1,0) (2,0) (2,2) (0,2) (0,1)` and select indexes 4, 5, 0, 1 and 2. The fit removes indexes 5 and 1 and keeps the corner at index 0. The splice moves the seam to `(2,0)` anyway because it sets the start to the end of the replacement span. This changes where a dash pattern or path-distance measurement starts.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: splice assumes any interior start anchor was removed
- confidence: sure

## Simplifying a zero-length span discards an endpoint promised to callers
- where: packages/geom/src/paths/simplifyPath.ts:129 (fitStops)
- scenario: Call simplifySpan on two straight-connected coincident anchors, the first with an incoming handle and the last with its own corner specification and outgoing handle. Dedupe leaves one sample, so the fit returns only the first anchor and copies the last anchor's outgoing handle onto it. The last anchor and its corner spec are lost despite the span contract retaining both endpoints.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: zero-length runs are skipped even where their endpoints must survive
- confidence: sure

## An infinite pass count hangs the public tangent fitter
- where: packages/geom/src/paths/schneiderFit.ts:149 (fitWithTangents)
- scenario: Fit three ordinary input points with `fitCubicWithTangents` and `passes: Infinity`, for example a caller trying to refine without a user-imposed cap. The loop has no convergence exit and never returns or rejects the input.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: nonfinite iteration count accepted
- confidence: sure

## Different roughening seeds can select exactly the same offsets
- where: packages/geom/src/paths/roughenPath.ts:24 (seedWord)
- scenario: Roughen the same path with seed `1.5` and with the signed integer `Math.imul(0x3ff80000, 0x27d4eb2f)`. The fractional seed's double has a zero low word and high word `0x3ff80000`, so both values take the same hash seed and give identical offsets despite the documented distinct-seed behavior.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: fractional seed mixed down into the same int32 space as literal integer seeds
- confidence: sure

## Curvature reach can stop off the stroke it detected
- where: packages/geom/src/paths/reachPath.ts:112 (reachToMeet)
- scenario: Use curvature mode with a quarter turn of search distance and place a thin transverse boundary through an interior point of the quarter-circle cubic approximation. The hit is found on that cubic, then `tugOpenEnd` rebuilds the shorter arc as a new cubic with different controls. Its endpoint lies on the ideal circle at the converted arc length, which generally differs from the interior point on the original cubic. Large curvature radii make the gap visible.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/tugPathEnd.ts
- size: function
- cause: detected extension is rebuilt instead of truncated at the crossing
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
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

<!-- done: 17 findings, files read: 15 -->
