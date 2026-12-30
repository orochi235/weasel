## An internal curve parameter can make a geometrically successful solve report failure
- where: packages/geom/src/constraints/solve.ts:311 (solvedAt)
- scenario: With maxIterations set to 1 for an interactive solve, lock a straight segment from (0,0) to (100,0) and a target at (25,0). Start a free anchor at (0,0), with both onPath on the segment and coincident with the target. The endpoint secant gives speed 100, so the first linearized step places the anchor within tolerance of x=25 and sets the cubic parameter near 0.25. At that parameter the solver's cubic is at x=15.625, even though the anchor is on the segment. The geometry checker finds no failures, but the stored parameter residual makes converged false with an empty unsatisfied list.
- evidence: read
- severity: medium
- size: line
- cause: judging convergence against stale auxiliary parameters
- confidence: sure

## Tracked edits drop constraints on a retained implicit subpath start
- where: packages/geom/src/constraints/pathConstraints.ts:117 (anchorsBefore)
- scenario: PathBuilder can build a near-origin path that starts with lineTo(50,0) and omits moveTo. The constraint API sees the implicit (0,0) as anchor 0. Add a fixed constraint to that anchor and move it with editAnchorSetTracked. The writer emits a moveTo for the retained start, but the tracker treats it as made because the original start had no stored point. anchorsBefore cannot recover the retained anchor, so constrainPathEdit drops the fixed constraint and lets the edited start move.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorOrigins.ts, packages/geom/src/paths/anchorSources.ts
- size: design
- cause: point origins cannot identify an implicit anchor
- confidence: sure

## Conflict diagnosis omits projections from its public options
- where: packages/geom/src/constraints/conflicts.ts:16 (ConflictingConstraintsOptions)
- scenario: A coincident constraint reads the same anchor through two views of one path, one offset by 10 on x with the same scale. This is a supported projection pattern for links. solveConstraints with those maps cannot satisfy it because moving the anchor moves both readings equally. Passing the same typed options object to conflictingConstraints is valid, but its public options omit projections and its current runtime forwarding through the spread actually honors them. Callers using a contextually typed object literal cannot select the same frame through the declared API.
- evidence: read
- severity: low
- size: line
- cause: the public options omit a supported solver field
- confidence: sure

## An anchor listed as both held and still loses its still priority
- where: packages/geom/src/constraints/system.ts:123 (mobilityOf)
- scenario: Combine held anchors [0,1] with still anchors [0] and solve horizontal on a segment from (0,0) to (20,10). The first pass leaves both anchors in place. In the pass meant to release only held anchors, the held assignment overwrites anchor 0's zero still mobility, so both endpoints move toward y=5. Anchor 0 should stay at y=0 because moving anchor 1 alone suffices.
- evidence: read
- severity: low
- size: line
- cause: held mobility overwrites the stronger still tier
- confidence: sure

## Files read

packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/meetings.ts
packages/geom/src/constraints/orient.ts
packages/geom/src/constraints/pathConstraints.ts
packages/geom/src/constraints/pathsCheck.ts
packages/geom/src/constraints/pathsEdit.ts
packages/geom/src/constraints/points.ts
packages/geom/src/constraints/projection.ts
packages/geom/src/constraints/remap.ts
packages/geom/src/constraints/residuals.ts
packages/geom/src/constraints/rounding.ts
packages/geom/src/constraints/solve.ts
packages/geom/src/constraints/sparse.ts
packages/geom/src/constraints/system.ts
packages/geom/src/constraints/types.ts
packages/geom/src/constraints/unfold.ts

<!-- done: 4 findings, files read: 19 -->
