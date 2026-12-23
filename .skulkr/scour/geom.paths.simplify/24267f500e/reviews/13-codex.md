## Reach skips a distinct boundary across a representable gap
- where: packages/geom/src/paths/reachPath.ts:201 (alreadyTouching)
- scenario: Tug the last end of M9990 0 L10000 0 tangentially toward M10000.0009765625 -5 L10000.0009765625 5. Both x values are stored exactly in Float32. The line intersection is at positive arc length, but the filter adds one Float32 step for each path and treats the entire one-step gap as already touching. Reach returns null with this as the only boundary, even though extending would change the stored endpoint and meet the boundary.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/reachPath.ts
- size: function
- cause: using a storage error budget as the definition of existing contact
- confidence: sure

## Reach advances to the far edge of a stroke it already overlaps
- where: packages/geom/src/paths/reachPath.ts:158 (crossingPieces)
- scenario: Reach tangentially from M-10 0 L0 0 toward M0 0 L20 0. The collinear intersection helper emits the two ends of the overlap. Reach discards the zero-distance hit at x=0 and accepts x=20, even though the end already meets that stroke and every point along the proposed extension is on it. With the same input and maxDistance 10 it accepts x=10, the artificial end of the search, as a hit.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/reachPath.ts, packages/geom/src/intersect/segmentIntersections.ts
- size: function
- cause: interpreting the far endpoint of an overlap as a new intersection
- confidence: sure

## Resample emits a fit after its tolerance check would still fail
- where: packages/geom/src/paths/resamplePath.ts:239 (fitPiece)
- scenario: Resample a long axis-aligned elbow such as M0 0 L10000 0 L10000 7000 with count 2, keepCorners false and tolerance 0.01. Equal halving leaves the corner in the interior of a piece even after six halvings, over 90 units from either end of that piece. The fitter must round the turn with a single cubic controlled by its horizontal and vertical end tangents. At depth six it emits the fit without checking the corner or further subdividing. The requested tolerance needs a split at the original joint or additional subdivisions.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: function
- cause: treating the recursion limit as successful convergence
- confidence: likely

## Schneider's single-cubic promise for collinear samples excludes reversals the API accepts
- where: packages/geom/src/paths/schneiderFit.ts:12 (schneiderFit)
- scenario: Fit the collinear samples (0,0), (100,0), (0,0), (100,0), (0,0) with tolerance 0.1. The input reverses three times and one cubic can only reverse twice in x. The implementation uses the recursive fitter for these samples and can split them into several C commands, despite the documented single degenerate cubic for collinear inputs. A caller relying on that output shape cannot count on it for a straight-line trace that doubles back.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/schneiderFit.ts
- size: line
- cause: documentation conflates collinear points and a monotone straight trace
- confidence: sure

## Resampling can make a retained rounded corner much sharper
- where: packages/geom/src/paths/resamplePath.ts:67 (resamplePathTracked)
- scenario: Put a round corner with setback 30 at (100,0) on M0 0 L100 0 L100 100. Resample with spacing 10 and keepCorners true. The refit sees just the two underlying lines and adds an anchor ten units from the corner on either side. The original setback fits at 30, but the same stored spec on the output is clamped to 10 by the new adjacent segments. The drawn outline changes by several units despite the default 0.5 tolerance.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: design
- cause: spacing anchors across the length reserved for a corner cut
- confidence: sure

## Simplifying a straight run can enlarge a neighboring rounded corner
- where: packages/geom/src/paths/simplifyPath.ts:154 (fitStops)
- scenario: On M0 0 L90 0 L100 0 L100 100 give (100,0) a round corner with setback 30. The incoming length of 10 clamps the original drawn setback to 10. Simplifying at tolerance 0.5 merges the two collinear incoming lines, keeps the corner anchor, and copies setback 30. The new incoming line is 100 units, so the rendered setback grows to 30 and the drawn path moves several units outside the requested tolerance.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/simplifyPath.ts
- size: design
- cause: preserving the requested corner setback while changing its effective clamp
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
