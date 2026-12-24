## Remapping can reverse an on-path constraint's curve
- where: packages/geom/src/constraints/pathConstraints.ts:103 (remapConstraints)
- scenario: Reverse an open cubic with an onPath constraint and remap using its tracked anchor origins. The endpoints map in the old order because the adjacency check accepts either direction. The solver then samples the reversed path's unused outgoing and incoming handles instead of the cubic's actual handles.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts, packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: adjacency check discards segment direction
- confidence: sure

## Link reference frames are ignored for axis and segment comparisons
- where: packages/geom/src/constraints/residuals.ts:251 (writeResiduals)
- scenario: A horizontal link compares anchors on two items with different y projection offsets. Anchors with equal world y pass even when their projected y differs. Length, equalLength, parallel, and perpendicular also read world coordinates despite PathLink declaring projections into the link frame.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/residuals.ts
- size: function
- cause: segment residuals bypass projection and its derivative
- confidence: sure

## Links that repeat an item use its first projection for every occurrence
- where: packages/geom/src/constraints/pathsEdit.ts:158 (projectionsOf)
- scenario: A coincident link lists one two-anchor path twice with an identity projection and a second projection translating x by 10. Linking local anchors 0 and 3, at world x 10 and 0 respectively, should hold. The second anchor is evaluated with the identity projection because lookup uses the first occurrence, so the link is reported broken.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/residuals.ts
- size: design
- cause: projection keyed by global anchor instead of operand occurrence
- confidence: sure

## Exactly vertical segments can stall a horizontal-and-length solve
- where: packages/geom/src/constraints/solve.ts:140 (solveWith)
- scenario: Start a segment at (0, 0) and (0, 10) with horizontal and length 10 constraints. Every gradient has zero x component while the segment is vertical. The least-squares solve stalls at vertical length 5, so collapse recovery never runs. A horizontal length-10 segment satisfies both constraints. The same case can make conflictingConstraints report those two constraints as a conflict.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/unfold.ts
- size: function
- cause: restart requires a collapsed segment
- confidence: sure

## A still anchor moves even when moving only the held anchor suffices
- where: packages/geom/src/constraints/solve.ts:103 (solveConstraints)
- scenario: Solve coincidence for points at (0, 0) and (100, 0), with the first held and the second still. The firm attempt cannot move either, and the next attempt enables both simultaneously. The still point moves about 0.1 units even though moving only the held point fulfills the constraint.
- evidence: read
- severity: medium
- size: function
- cause: both mobility tiers relax in the same pass
- confidence: sure

## Explicit identity projections turn an intended join into a collapse conflict
- where: packages/geom/src/constraints/check.ts:59 (collapsedBy)
- scenario: Solve horizontal and coincident constraints on the same nonzero segment. Coincidence intentionally joins its endpoints, so horizontal accepts the collapse without projections. Supplying an identity map for both endpoints of the coincident constraint produces the same geometry but marks horizontal unsatisfied because any projection map suppresses the join exemption.
- evidence: read
- severity: medium
- size: function
- cause: projection presence substitutes for comparing the endpoint transforms
- confidence: sure

## Opening a closed subpath can remap a two-segment constraint onto a nonexistent edge
- where: packages/geom/src/constraints/pathConstraints.ts:140 (remapConstraintsJoining)
- scenario: Open a closed square at anchor 0, giving the new order 0, 1, 2, 3, 0. Remap a perpendicular constraint on old segments [3, 0] and [0, 1]. The first pair chooses the final copy of anchor 0, and that same copy gets reused for the second pair even though only the initial copy is adjacent to 1.
- evidence: read
- severity: medium
- size: function
- cause: one chosen copy shared across distinct segment operands
- confidence: sure

## A held point shared by multiple on-path constraints is pre-snapped to the last curve
- where: packages/geom/src/constraints/system.ts:201 (settle)
- scenario: Drag a point originally at the intersection of a horizontal and a vertical segment, with onPath constraints to both and unheld endpoints. The firm solve snaps the held point to each curve in turn, so the second snap can undo the first. It then solves by moving free endpoints around the displaced point. Swapping the two constraints can change the held point's final position.
- evidence: read
- severity: medium
- size: function
- cause: sequential single-curve initialization overwrites shared held coordinates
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

<!-- done: 8 findings, files read: 13 -->
