## Skipping an undrawn onPath still forces the path solve to fail
- where: packages/geom/src/constraints/pathConstraints.ts:62 (solvePathConstraints)
- scenario: On an open three-anchor polyline, pass an onPath naming the undrawn diagonal [0, 2] and set skip to [0]. The constraint should appear in unsatisfied while the solve converges, as it does for any explicitly skipped inapplicable constraint in the point solver. The wrapper adds it to unsatisfied correctly, but forces converged to false regardless of skip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional convergence veto for undrawn constraints
- confidence: sure

## The stored-path checker allows rounding from controls a straight segment does not store
- where: packages/geom/src/constraints/check.ts:188 (unsatisfiedConstraints)
- scenario: With a path origin of (0, 0), put a straight segment from (0, 40000) to (100, 40000) and constrain a separate anchor at (50, 40000.0078125) to lie on it. The exact midpoint parameter gives a vertical miss of 0.0078125. Two Float32 rounding errors at that magnitude can account for at most 0.00390625 in the distance, and even the checker's conservative coordinate bound plus tolerance is under 0.006. The checker additionally budgets the synthetic cubic controls as independent stored handles, lifting the allowance to about 0.00934 and accepting the off-segment anchor.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/rounding.ts, packages/geom/src/constraints/residuals.ts
- size: function
- cause: rounding budget calculated in packed offset coordinates
- confidence: sure

## A coincidence through a flattened view excuses an unrelated world-space collapse
- where: packages/geom/src/constraints/check.ts:58 (meetings)
- scenario: Give solveConstraints anchors (0, 0) and (0, 10), world-space horizontal and vertical constraints on their pair, and a coincidence between them read through the same projection with scale (1, 0). The projected coincidence already holds and imposes no condition on the anchors' world y coordinates. The other two constraints can hold only by shrinking the segment to a point, but the checker groups the anchors as if the coincidence required a world-space meeting and reports convergence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal projections assumed to be invertible
- confidence: sure

## The path solver rejects stored geometry that the path checker accepts
- where: packages/geom/src/constraints/pathConstraints.ts:55 (solvePathConstraints)
- scenario: Store a line at origin (0, 0) whose endpoint y coordinates are 40000 and 40000.00390625. Give it a fixed constraint for each end and a horizontal constraint. The path checker accepts the one-Float32-step difference within its storage allowance. Solving the same path with default options cannot move either anchor and reports horizontal as unsatisfied because the wrapper never supplies the stored-path rounding settings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: path wrapper omits float32 judging defaults
- confidence: sure

## An unrelated edit silently deletes an already-broken onPath whose segment never existed
- where: packages/geom/src/constraints/remap.ts:94 (remapThrough)
- scenario: On an open path with four anchors, keep a saved onPath binding anchor 3 to the undrawn diagonal [0, 2], then drag anchor 1 with a tracked edit that preserves every anchor and edge. The edit recognizes the old binding as already broken, but remapThrough drops it before it can be skipped and reported. The returned constraints and unsatisfied arrays omit it entirely, though constrainPathEdit promises to report previously broken constraints and the edit did not break or remove the binding's segment or anchors.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: no distinction between a removed segment and a preexisting undrawn pair
- confidence: sure

## Rounding on one axis masks coincidence errors on the other
- where: packages/geom/src/constraints/check.ts:190 (unsatisfiedConstraints)
- scenario: For origin (0, 0), check two stored anchors at (40000, 0) and (40000, 0.004) for coincidence. Their x coordinates agree, and storing their y coordinates can round them by far less than the 0.004 vertical separation. The per-axis budget is about 0.00477 on x and effectively zero on y. Adding the budget's vector length to the tolerance lets the x allowance pay for the y miss and reports coincidence.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: isotropic tolerance applied to directional rounding
- confidence: sure

## Translating an anchor gives deliberately edited handles the old path's rounding allowance
- where: packages/geom/src/constraints/rounding.ts:57 (storedRounding)
- scenario: Start with a tangent anchor at (0, 40000) and controls at (-10, 40000) and (10, 40000), stored from (0, 0). Translate the path by (0, 10), rebase storage at (0, 40010), and deliberately lift the outgoing control by 0.005 in the same edit. Pass the edit as locked to constrainPathsEdit to check whether the tangent still holds. The new storage contributes negligible vertical rounding. The single-anchor tangent automatically passes the common-translation check, however, and the old rounding allowance is computed for both handles using their new offsets. The edit reports the tangent as satisfied even though the kink exceeds tolerance and the lifted handle was stored afresh.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: translation eligibility ignores handle edits
- confidence: sure

## Held anchors chained through onPath settle differently when hold order changes
- where: packages/geom/src/constraints/system.ts:202 (startOnPaths)
- scenario: Start A at (0, 0), B at (5, 0) and C at (10, 0). Bind A to B–C and B to a separate fixed segment from (-10, 0) to (0, 0). With held [A, B], A snaps to x=5 on the old B–C segment, then B slides to x=0, extending the segment so A stays at x=5. With held [B, A], A stays at x=0 and B makes the same move. Both converge immediately although holding the same anchors should give the same result, and A can stay at its input position once B is placed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequential snapping reads partially updated segments
- confidence: sure

## Snapping through a flattened view can deform a segment the held anchor could slide onto
- where: packages/geom/src/constraints/system.ts:212 (startOnPaths)
- scenario: Bind a held anchor initially at (0, 0) to a free straight segment from (1, 0) to (-1, 10). Read the anchor through a projection with scale (0, 1), and read the segment in world space. The anchor can slide to y=5, landing on the segment where it crosses x=0. The initial snap instead finds the nearest point on the whole segment at about (0.96, 0.19), applies just the y displacement, and freezes the anchor at (0, 0.19) on the first pass. The solver then moves the segment to meet this off-segment point instead of preserving it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nearest-point snap ignores unreachable axes
- confidence: sure

## Files read

packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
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

<!-- done: 9 findings, files read: 18 -->
