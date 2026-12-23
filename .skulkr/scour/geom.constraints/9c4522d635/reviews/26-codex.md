## Opening a closed subpath can turn an on-path constraint into a tautology
- where: packages/geom/src/constraints/pathConstraints.ts:138 (remapConstraintsJoining)
- scenario: Attach an anchor to its own one-anchor cubic loop, then open the loop at that anchor. The old index has two endpoint copies and the segment search finds the pair of distinct copies, but chosen stores only one copy per old index. The remapped segment therefore names the same endpoint twice, and constrainPathsEdit drops the attachment even though the original cubic survives between the copies.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: remapping by old index loses distinct endpoint occurrences
- confidence: sure

## Repeated paths in a link lose the projections of later occurrences
- where: packages/geom/src/constraints/pathsEdit.ts:159 (projectionsOf)
- scenario: Link anchor 0 of a two-anchor path through its first occurrence and anchor 1 through its second occurrence using paths [0, 0]. With world x positions 0 and 10 and projection offsets 0 and -10, they coincide in the supplied frame. Both anchors receive the first projection, so the link is treated as already broken and skipped.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/residuals.ts
- size: design
- cause: projection lookup uses the first occurrence of an item
- confidence: sure

## Several link kinds silently ignore their reference-frame projections
- where: packages/geom/src/constraints/residuals.ts:251 (writeResiduals)
- scenario: A horizontal PathLink connects points at (0, 0) and (10, 20), with a projection translating the second path by (0, -20). They are level in the link's reference frame, but the horizontal branch reads raw dy and reports the link broken. Length, vertical and the two-segment measurements also bypass the projected coordinates. PathLink accepts projections with all these kinds.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: projection support depends on the residual kind but the link type accepts it universally
- confidence: sure

## Opening a two-anchor loop can move an attachment to the opposite curve
- where: packages/geom/src/constraints/pathConstraints.ts:138 (remapConstraintsJoining)
- scenario: A lens runs from A to B along its upper cubic and from B to A along its lower cubic. An anchor on the lower cubic has an onPath segment [B, A]. Cut at A to get [A-start, B, A-end]. The search accepts [B, A-start] because the upper cubic connects them in the opposite order. constrainPathsEdit then orients that pair to [A-start, B] and solves against the upper cubic, although the lower cubic survives as [B, A-end].
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: undirected adjacency used to choose a directed curve
- confidence: sure

## A still anchor moves even when the held anchor can satisfy the link alone
- where: packages/geom/src/constraints/solve.ts:117 (solveConstraints)
- scenario: An edited anchor at x=100 is held, its coincident partner on an unchanged path is still at x=0, and neither is locked. The firm solve fails and the retry enables both mobilities at once. The unchanged anchor moves by about 0.1 units despite the held anchor being able to close the entire 100-unit gap by itself. The still option promises to give way only when held anchors cannot satisfy the constraint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: both priority tiers relax in the same retry
- confidence: sure

## An unrelated failure discards a successful collapse retry
- where: packages/geom/src/constraints/solve.ts:142 (solveWith)
- scenario: Solve perpendicularity between two initially parallel nonzero segments, with one segment fixed and the other free, alongside an unrelated fixed constraint naming a removed anchor. The first perpendicularity solve can shrink the free segment because its initial angular derivative is zero. The turned restart can make the free segment perpendicular at its original length, but the invalid fixed constraint stays unsatisfied and causes the successful restart to be discarded. The free segment is returned collapsed even though its constraint could be satisfied independently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry acceptance requires unrelated constraints to pass
- confidence: likely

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
