## Sliding initialization releases a held anchor before trying to move the rest of the geometry
- where: packages/geom/src/constraints/system.ts:242 (startOnPaths)
- scenario: Drag two coincident anchors together from (5,0) to (5,5), holding both. One also has an onPath binding to a movable segment from (0,0) to (10,0). Moving only the segment can satisfy both constraints. The sliding initialization snaps just the bound anchor back to (5,0), ignoring the coincidence, then freezes both anchors at different heights in the hold-first pass. The fallback can move both held anchors, starting one from the snapped position again.
- evidence: read
- severity: medium
- size: function
- cause: sliding initialization overwrites the held position before the full constraint system is tried
- confidence: likely

## A tracked edit loses constraints on an untouched implicit subpath start
- where: packages/geom/src/constraints/pathConstraints.ts:116 (anchorsBefore)
- scenario: Use the supported command stream M0 0 L0 10 Z L100 0 from anchorOrigins.test.ts. The open line starts at flat anchor 2, and a horizontal constraint on [2,3] initially holds. In a tracked edit move its endpoint 3 up. Writing the edit spells the start out as an M, but the old start had no stored point, so anchorsBefore cannot map it back to anchor 2 and the edit drops the constraint as if it had deleted the start.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorOrigins.ts
- size: design
- cause: point provenance alone cannot identify a kept anchor that had no stored point
- confidence: sure

## The on-path checker can reject a point that landed off the curve solely through Float32 rounding
- where: packages/geom/src/constraints/check.ts:153 (unsatisfiedConstraints)
- scenario: With Float32 storage based at zero, take a straight segment from (99999,-1) to (100001,1). An anchor placed on it at (100000.0035,0.0035) stores as approximately (100000,0.0035). The nearest point to the stored anchor is approximately (100000.00175,0.00175). At that parameter the checker sees a y miss of 0.00175, outside its 0.001 tolerance and negligible y rounding allowance. At the authored parameter the y miss is zero and the entire x miss is within the rounding allowance, so this placement should hold under the storage policy.
- evidence: read
- severity: medium
- size: function
- cause: nearest parameter is chosen by Euclidean distance before applying coordinate-dependent rounding allowances
- confidence: sure

## A flattened tangent cannot recover when equally long handles point the same way
- where: packages/geom/src/constraints/unfold.ts:139 (displacedStart)
- scenario: Solve a tangent on an anchor at (0,0) with both handles at (10,0), using a projection with scale (1,0). Reversing either handle along x satisfies the tangent with both lengths intact. The tangent Jacobian only shrinks the two handles equally in this frame, so the damped steps preserve the symmetry and the collapse check rejects the result. The turned restart has no segment for a tangent, and the displaced restart changes only the anchor position, which leaves the original handle offsets unchanged. The solver therefore reports failure for a satisfiable tangent.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: stationary-point restarts never perturb handle offsets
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
