## Joining open paths can silently change which parts fill after a default change
- where: packages/geom/src/paths/pathOrigin.ts:204 (joinedOpenFill)
- scenario: With the default set to 'close', join two open triangles, one inheriting the default and one explicitly set to 'close'. The join emits no warning. Change the default to the open-stroke rule and both triangles in the join stop filling, including the one that explicitly requested closure. Before joining, only the inheriting triangle changes. Reversing the order instead makes both stay filled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: compares effective rules at join time and discards the distinction between inherited and explicit rules
- confidence: sure

## An implicit subpath start can lose its position when paths are joined
- where: packages/geom/src/paths/pathOrigin.ts:161 (joinedOrigin)
- scenario: Join a path near zero with a second path measuring from x = 1000000.03125 and opening with an implicit line whose endpoint is stored as x = -1000000. The second path starts at 1000000.03125 and ends at 0.03125. The origin selector sees only the explicit endpoints, keeps the first path's zero frame, and rounds the synthetic M to 1000000. An origin of 500000 preserves both positions in this example.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only explicit coordinate pairs participate in origin selection
- confidence: sure

## Simplifying a straight run retains an unnecessary anchor at a repeated point
- where: packages/geom/src/paths/simplifyPath.ts:170 (isCorner)
- scenario: Simplify M0 0 L10 0 L10 0 L20 0 at tolerance 0.5. Both anchors at x = 10 are classified as corners because each has an adjacent zero vector. The two nonempty runs are fitted separately, leaving a middle anchor on a straight line that one segment can reproduce exactly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-length neighbors supply a false turn and also interrupt straight-run grouping
- confidence: sure

## Tiny resampling tolerances can silently produce a fit outside the requested error
- where: packages/geom/src/paths/resamplePath.ts:239 (fitPiece)
- scenario: Resample M0 0 L100 0 L100 200 with keepCorners false, count 2 and tolerance 0.000001. The corner is one third of the way along and lies between dyadic split stations. The piece containing it still spans the corner after the sixth halving. The function emits a cubic there without checking the error, even though splitting at the source joint would reproduce the right angle exactly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subdivision limit bypasses the acceptance test
- confidence: likely

## Reaching a nearby stroke in the same path can miss it after changing coordinate frames
- where: packages/geom/src/paths/reachPath.ts:55 (strokesOf)
- scenario: In a polygon measured from (10000, 0), draw an open horizontal line ending at local (0, 0) and a second vertical stroke at local x = 0.00025 crossing y = 0. Reach the first line's last end in tangent mode. The original offsets distinguish the boundary from the endpoint. Re-encoding the second subpath without its origin stores world x in Float32 and rounds the stroke onto x = 10000. The search then ignores the zero-distance intersection. Passing the same origin-bearing vertical stroke as a separate boundary preserves the crossing ahead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: own-stroke extraction drops the polygon's precision frame
- confidence: sure

## Simplifying multiple selected runs rescans the entire subpath for each run
- where: packages/geom/src/paths/simplifyAnchors.ts:51 (simplifyAnchorsAt)
- scenario: On a long editable polyline, select repeating groups of three anchors separated by one unselected anchor and simplify the selection. Each three-anchor run calls simplifySpan, which recalculates corner breaks and long straights across the entire subpath. Doubling both the polyline and this selection quadruples the work before accounting for fitting, making this operation stall on sufficiently detailed outlines. Each run uses the same original subpath and settings, so it can share that analysis.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/simplifyPath.ts
- size: design
- cause: subpath-wide break detection inside the per-run loop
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

<!-- done: 6 findings, files read: 16 -->
