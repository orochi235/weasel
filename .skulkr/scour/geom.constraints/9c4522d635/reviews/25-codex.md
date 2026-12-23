## Opening a closed subpath can remap a two-edge constraint onto a nonexistent edge
- where: packages/geom/src/constraints/pathConstraints.ts:134 (remapConstraintsJoining)
- scenario: Open a closed triangle at anchor 0, producing old-anchor order [0,1,2,0]. An equalLength constraint on edges [0,1] and [2,0] should follow the surviving edges [0,1] and [2,3]. The first edge puts 0 → 0 in the shared map, so the second is returned as [2,0], a chord across the opening.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one mapping per old anchor instead of per segment occurrence
- confidence: sure

## Repeating a path in a projected link loses its second projection
- where: packages/geom/src/constraints/pathsEdit.ts:159 (projectionsOf)
- scenario: Use paths [0,0] with an identity map for the first occurrence and an x translation of +10 for the second. A coincident link from anchor (10,0) through the first occurrence to anchor (0,0) through the second already holds in its link frame. The before check uses the identity for both anchors and marks the link broken, so the edit skips it. The link's declared projections are parallel to occurrences in paths, and its anchor numbering distinguishes those occurrences.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/residuals.ts, packages/geom/src/constraints/solve.ts
- size: design
- cause: projection lookup uses the first path occurrence
- confidence: sure

## Still anchors move even when releasing held anchors alone can satisfy the constraints
- where: packages/geom/src/constraints/solve.ts:103 (solveConstraints)
- scenario: Solve a coincidence between a held anchor at (1000,0) and a still anchor at (0,0). The firm pass fails and the next pass frees both. Their relative mobilities put the meeting point near (0.999,0), moving the still anchor by about one unit even though moving the held anchor alone can satisfy the coincidence. This can shift the untouched path during a linked edit where the user only moved the other path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both mobility tiers relax in the same pass
- confidence: sure

## An identity projection changes whether an intentional coincidence exempts a collapse
- where: packages/geom/src/constraints/check.ts:59 (collapsedBy)
- scenario: Solve a horizontal edge together with a coincidence joining its two endpoints, starting with the endpoints a visible distance apart. The collapse is accepted with no projection entry for the coincidence. Give that same coincidence an empty projection map, which reads exactly the same coordinates, and the collapse is reported as a conflict. PathsEdit can produce an empty map from a projections array containing only null entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: map presence treated as a change of coordinate frame
- confidence: sure

## An edit can pass using the old origin's rounding allowance
- where: packages/geom/src/constraints/pathsEdit.ts:244 (constrainPathsEdit)
- scenario: Start with a horizontal segment from (0,0) to (10,0), then supply a locked after path from (0,1000000) to (10,1000000.05), built with PathBuilder's origin near the new segment. The solve cannot move either anchor, yet reports the horizontal constraint satisfied because it calculates about 0.119 units of y slack using the old origin. Checking the already-stored after path from its actual origin gives about 0.001 units of tolerance and flags the 0.05 miss. This discrepancy exists before any solver output is encoded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: changed anchors are judged against the old storage origin
- confidence: sure

## A held anchor snapped to two intersecting segments can be reported unconverged with no failed constraints
- where: packages/geom/src/constraints/system.ts:202 (settle)
- scenario: With maxIterations: 0, a held anchor at (2,3) has onPath constraints on a locked horizontal segment from (0,0) to (10,0) and a locked vertical segment from (5,-5) to (5,5), in that order. Initialization snaps it first to (2,0) and then to (5,0). Both constraints hold at the returned point, but the horizontal residual still uses the parameter for (2,0), so solveConstraints returns converged: false and unsatisfied: [].
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: later initialization snaps invalidate earlier curve parameters
- confidence: sure

## Files read
packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/pathConstraints.ts
packages/geom/src/constraints/pathsEdit.ts
packages/geom/src/constraints/points.ts
packages/geom/src/constraints/residuals.ts
packages/geom/src/constraints/solve.ts
packages/geom/src/constraints/sparse.ts
packages/geom/src/constraints/system.ts
packages/geom/src/constraints/types.ts
packages/geom/src/constraints/unfold.ts
<!-- done: 6 findings, files read: 13 -->
