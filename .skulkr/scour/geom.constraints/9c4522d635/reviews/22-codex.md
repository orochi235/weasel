## Opening a closed path can remap a two-segment constraint onto a nonexistent segment
- where: packages/geom/src/constraints/pathConstraints.ts:140 (remapConstraintsJoining)
- scenario: Open the closed triangle A → B → C → A at A, giving A₀ → B → C → A₁. A perpendicular constraint comparing A–B and C–A should retain both incident edges. The first pair selects A₀, and the second pair finds C–A₁ but cannot replace the shared choice, so the constraint instead measures C–A₀ across the open ends. Moving one copy then measures the wrong segment.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: function
- cause: one duplicate choice per old anchor across distinct segment occurrences
- confidence: sure

## Path solve can report a dimension that its returned path does not have
- where: packages/geom/src/constraints/pathConstraints.ts:49 (solvePathConstraints)
- scenario: Solve a line from (0,0) to (100000,0) with anchor 0 fixed and length 100000.003. The float64 solve moves anchor 1 to approximately 100000.003 and reports convergence with default tolerance. The returned path stores the endpoint as float32 at 100000 for a zero-origin path, missing the dimension by 0.003. The returned points and status describe the pre-storage geometry.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: function
- cause: result assembled before path coordinate rounding
- confidence: sure

## A link listing one path twice loses the second reference transform
- where: packages/geom/src/constraints/pathsEdit.ts:159 (projectionsOf)
- scenario: Use paths [0,0] to link anchor 0 from one occurrence and anchor 1 from the second occurrence of a two-anchor path. With anchors at x=0 and x=10 and a second projection translating x by -10, the projected coincidence already holds. Both anchors instead take the first map, so the link is marked broken before the edit and skipped.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/constraints/residuals.ts
- size: design
- cause: projections indexed by item identity rather than link occurrence
- confidence: sure

## Opening a one-anchor curve loop drops a constraint on its surviving curve
- where: packages/geom/src/constraints/pathConstraints.ts:141 (remapConstraintsJoining)
- scenario: Attach another anchor to the curved segment [A,A] of a one-anchor closed subpath, then cut the loop at A using openSubpathAt. The same cubic now runs from copy A₀ to copy A₁. The remapper finds those two endpoints but records only one choice for A, yielding [A₀,A₀]. constrainPathsEdit then discards the onPath constraint because the open subpath has no self-segment.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts
- size: function
- cause: repeated endpoint indices cannot resolve to distinct copies
- confidence: sure

## An identity reference transform makes an intentional coincidence fail collapse detection
- where: packages/geom/src/constraints/check.ts:59 (collapsedBy)
- scenario: Solve a nonzero horizontal segment with both horizontal and coincident constraints on its endpoints. Supply an identity projection on each endpoint of coincident, as when a reference view has the same transform as the world. The endpoints meet as requested, but the presence of the map stops the coincidence from exempting the horizontal constraint. The solver flags a conflict that disappears if the identical coordinate maps are omitted. An empty projection map causes the same discrepancy.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: map presence used as a proxy for different endpoint frames
- confidence: sure

## A stationary path moves even when the dragged anchor alone can satisfy its link
- where: packages/geom/src/constraints/solve.ts:103 (solveConstraints)
- scenario: Drag one endpoint of an initially coincident cross-path link by 1000 units and leave the other path untouched with yields unset. The firm pass cannot restore coincidence while both endpoints are held. The relaxed pass frees both with a 1000:1 mobility ratio, moving the stationary endpoint about one unit even though moving the dragged endpoint alone satisfies the link. PathsEditItem promises stationary anchors give way only when the edited path cannot satisfy the constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: held and still tiers relax in the same pass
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
