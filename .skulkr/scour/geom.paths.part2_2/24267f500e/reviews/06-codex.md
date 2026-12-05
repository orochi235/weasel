## Joining a rebased first part can turn a leading close into a visible dot
- where: packages/geom/src/paths/pathOrigin.ts:137 (leadOf)
- scenario: Join a first part with commands `Z M1 0 L2 0` at origin zero and a second part near x = 100000. The first part's leading close is inert alone, but rebasing inserts an M before it and turns it into a closed point contour that can draw a dot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only later parts skip leading closes
- confidence: sure

## Equalizing handles ignores a forward intersection when either handle overshoots it
- where: packages/geom/src/paths/poiseHandles.ts:155 (equalizeSegmentHandles)
- scenario: Anchors at (0,0) and (10,20) have tips at (15,0) and (10,5). Their forward rays meet at (10,0). The two shares are 1.5 and 0.75, so the common share should be 1.125. The fallback leaves both lengths at 15 and returns false.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: ray intersection compared against current tip distances
- confidence: sure

## Direction marks omit nonzero segments at small scales
- where: packages/geom/src/paths/pathStructure.ts:133 (unit)
- scenario: An open line from (0,0) to (1e-10,0) gets no direction mark, although its midpoint and +X heading are well defined and the API calls for a mark on every nonzero segment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absolute length cutoff
- confidence: sure

## Reach skips a distinct nearby boundary at ordinary document coordinates
- where: packages/geom/src/paths/reachPath.ts:128 (reachToMeet)
- scenario: Extend `M9990 0 H10000` toward vertical walls at x = 10000.005 and x = 10001. With no explicit origin, the touching threshold is 0.01, so the first wall is skipped and the end jumps to the second. The first wall is about five float32 steps away and is the first distinct stroke the ray meets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coordinate-scaled touch exclusion applied to every crossing
- confidence: sure

## A single oversized repeat is off-center on an open path
- where: packages/geom/src/paths/repeatAlongPath.ts:88 (uncapped)
- scenario: On a 10-unit open line, `stationsAlongPath(line, { count: 1 }, 20)` places its center at distance 10 with default alignment. The documented middle placement for copies wider than the path calls for distance 5.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: oversized placement requires more than one copy
- confidence: sure

## Resampling never adds anchors to a one-anchor cubic loop
- where: packages/geom/src/paths/resamplePath.ts:63 (resamplePath)
- scenario: Resample `M0 0 C0 30 30 30 0 0 Z` with `{count: 8, keepCorners: false}`. The closing cubic folds onto the first anchor, so the subpath has one anchor but positive length. Its geometry passes through unchanged with one anchor instead of receiving evenly spaced anchors.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: anchor count used as a proxy for a drawable span
- confidence: sure

## Pucker and bloat stretch a stroke dot into a curve
- where: packages/geom/src/paths/puckerBloatPath.ts:36 (puckerBloatPath)
- scenario: Apply amount 0.5 to `M0 0 L0 0 M100 0 L110 0`. The dot anchor moves to x = 13.75 and its formerly coincident handles move to x = -27.5, producing a roughly 31-unit retraced stroke in place of the one displaced point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: degenerate stroke controls displaced independently of its point
- confidence: sure

## Roughening samples a stroke dot repeatedly and connects the copies
- where: packages/geom/src/paths/roughenPath.ts:51 (roughenPath)
- scenario: Roughen `M5 5 L5 5` with size 1 and default detail. The six samples all start at the dot, receive different offsets, and become a five-segment zigzag. The outline has only one point to roughen and should remain a displaced dot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: point contours subdivided as nonzero segments
- confidence: sure

## Segment operations miss the closing cubic of a one-anchor loop
- where: packages/geom/src/paths/pathStructure.ts:108 (directionMarks)
- scenario: Decode `M0 0 C0 30 30 30 0 0 Z`. It has one anchor with two handles and a real closing segment, which reverseSubpaths can reverse. Direction marks omit the segment, selecting the anchor yields no segment to convert, and the poise grip is absent. All three callers use segmentEnds, which rejects every single-anchor subpath.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: function
- cause: closing segment lookup excludes single-anchor cubic loops
- confidence: sure

## Repeating a shape with an implicit start leaves that start untranslated
- where: packages/geom/src/paths/repeatAlongPath.ts:113 (repeatAlongPath)
- scenario: Repeat an origin-free polygon containing only `L10 0`, whose implicit start is (0,0), along a horizontal open guide from (100,0) to (110,0). With one copy, the endpoint moves to (110,0), but transformPath maps only stored coordinates and chooses no origin at this scale. The copy still starts at (0,0) and is 110 units long instead of 10.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/transformPath.ts
- size: function
- cause: affine transform omits the implicit initial point
- confidence: sure

## Tangent fitting discards the solvable handle when the other reaches its lower bound
- where: packages/geom/src/paths/schneiderFit.ts:219 (solveLS)
- scenario: Fit samples (0,0), (5,3), (10,0) with tangents (1,0) and (0,1), parameters [0,0.5,1], and zero refinement passes. The midpoint equations give handle lengths 0 and 8. Even with a strictly positive minimum for the first, keeping the second at 8 minimizes its independent error. The fallback instead sets both to 10/3, moving the fitted midpoint to (6.25,1.25).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: infeasible least-squares component triggers a two-handle heuristic
- confidence: sure

## Arc length underflows to zero for a finite nonzero line
- where: packages/geom/src/paths/segmentLength.ts:43 (safeSquare)
- scenario: `segmentLength([0, 0, 1e-200, 0], 2)` returns zero. The component's square rounds to zero, which is accepted as a safe sum, although the line length 1e-200 is representable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: underflowed squares treated as an exactly zero norm
- confidence: sure

## An overflowing derivative makes a representable Bézier length infinite
- where: packages/geom/src/paths/segmentLength.ts:31 (velocity)
- scenario: `segmentLength([0, 0, 1e308, 0, 1e308, 0], 2)` measures a monotone quadratic along the x axis. Its exact length is 1e308, but samples near t = 0 overflow on the factor of two in its speed and the integrator returns Infinity.
- evidence: read
- severity: low
- fix:
- size: design
- cause: velocity and quadrature computed at unscaled magnitude
- confidence: sure

## Simplifying selected anchors can move a closed path's start to a different visit to the same point
- where: packages/geom/src/paths/simplifyAnchors.ts:69 (seamIn)
- scenario: For `M0 0 L0 -10 L0 0 L5 0 L10 0 Z`, simplify flat indices [2,3,4,0] with a small positive tolerance. The run loses index 3, but retains both visits to (0,0). The old start is the run's last anchor, while seamIn chooses its first anchor by coordinate match. The new start points toward (10,0) instead of (0,-10).
- evidence: read
- severity: low
- fix:
- size: function
- cause: anchor identity inferred from position alone
- confidence: sure

## Capping repeat copies moves the retained prefix when the run is end-aligned
- where: packages/geom/src/paths/repeatAlongPath.ts:60 (stationsAlongPath)
- scenario: On a 100-unit open line, request zero-width stations with spacing 0.0005 and end alignment. The uncapped run has 200001 stations starting at zero. The warning says it places the first 100000, but aligning only the truncated sequence makes the first returned station start at about 50.0005.
- evidence: read
- severity: low
- fix:
- size: function
- cause: alignment measured after truncating the run
- confidence: sure

## Simplification drops stored corner settings at a coincident open start
- where: packages/geom/src/paths/simplifyPath.ts:140 (fitStops)
- scenario: Simplify `M0 0 L0 0 L10 0` with a corner spec on the first anchor and none on the second. Both anchors qualify as breaks, but the span between them is skipped after deduplication. The new first anchor gets its metadata from the second anchor, so the original open start loses its stored corner setting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: skipped stationary run changes the source of the open start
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

<!-- done: 16 findings, files read: 15 -->
