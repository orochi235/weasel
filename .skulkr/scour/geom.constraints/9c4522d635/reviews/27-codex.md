## Path checking accepts a reversed segment and measures the wrong handles
- where: packages/geom/src/constraints/pathsCheck.ts:56 (unsatisfiedPathConstraints)
- scenario: On an open cubic from anchor 0 to 1 with raised outgoing and incoming handles, constrain a third anchor at the cubic midpoint with segment [1, 0]. The topology check accepts the pair, and edit remapping recognizes and normalizes it, but the stored-path check reads anchor 1's outgoing and anchor 0's incoming handles. With both absent it measures the chord and reports the midpoint off the segment. Resolve the pair to the actual directed segment and reorder its projections consistently.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: topology accepts either endpoint order but residuals expect path order
- confidence: sure

## Replacing a constraint list can succeed with a missing anchor
- where: packages/geom/src/constraints/pathsEdit.ts:283 (constrainPathsEdit)
- scenario: Replace a two-anchor path's list with a fixed constraint on anchor 2, such as when applying a saved list for a longer version of the path. The replacement returns the constraint in unsatisfied and reports converged because the misfit was dropped before the solve. The replacement contract requires every constraint in the new list to hold.
- evidence: read
- severity: medium
- size: line
- cause: convergence ignores misfits in replacement lists
- confidence: sure

## Segment lookup returns a segment to the end-of-path sentinel
- where: packages/geom/src/constraints/pathConstraints.ts:123 (segmentBetween)
- scenario: In path-tools' drawnSegments, a cross-path pair between the last anchor of the preceding path and the last anchor of the current open path is converted to local indices by subtracting the current path's base. The preceding anchor becomes -1, which matches the current path's end sentinel. The caller receives a drawn segment spanning two paths even though neither draws it.
- evidence: read
- severity: low
- size: line
- cause: end sentinel compared as an anchor index
- confidence: sure

## The path solver can converge on a segment the path does not draw
- where: packages/geom/src/constraints/pathConstraints.ts:48 (solvePathConstraints)
- scenario: For an open right-angle path with anchors 0, 1, 2 and a fourth anchor on the diagonal from 0 to 2, solve an onPath constraint on anchor 3 naming [0, 2]. The solver constructs a chord between those points and reports convergence, while unsatisfiedPathConstraints rejects the same constraint because those anchors do not share a segment.
- evidence: read
- severity: medium
- size: function
- cause: path wrapper passes point-only constraints through without checking segment topology
- confidence: sure

## A split segment's constraint can migrate to a newly added closing edge
- where: packages/geom/src/constraints/remap.ts:63 (followSegment)
- scenario: In one tracked edit, split an open two-anchor cubic and join its first and last ends with joinSubpathEnds. The old cubic now has an intermediate anchor. The fallback matches the new reverse closing edge between the original endpoints and moves an onPath constraint onto it. The split segment's constraint should be dropped.
- evidence: read
- severity: medium
- size: function
- cause: opposite-direction fallback ignores whether the edit reversed the old segment
- confidence: sure

## A perpendicular segment cannot reopen from coincident ends along the fallback direction
- where: packages/geom/src/constraints/unfold.ts:84 (turnedStart)
- scenario: Expand a zero-length segment to length 100 and make it perpendicular to a fixed 45-degree guide, with one of the expanding segment's ends fixed. The length gradient opens the segment at 45 degrees, parallel to the guide. Subsequent length and perpendicular gradients are along the same line, and the retry discards this case because the segment started collapsed. A length-100 segment at right angles to the guide is feasible.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/residuals.ts
- size: function
- cause: the escape pass excludes a zero-length starting segment even when the solve opened it in a stationary direction
- confidence: sure

## Float32 tolerance counts rounding that cancels on a shared anchor
- where: packages/geom/src/constraints/check.ts:177 (unsatisfiedConstraints)
- scenario: Measure a length between two views of the same anchor, supported by repeated path entries. At x=40000 stored from zero, use two unit-scale maps differing by an x translation of 10, and request length 10.002. The measured length is always 10, regardless of storage rounding, but the check adds both absolute x derivatives and grants about 0.00477 in rounding slack, passing the impossible length.
- evidence: read
- severity: medium
- size: function
- cause: absolute derivatives summed before combining terms for the same coordinate
- confidence: sure

## Tangent misses are measured in world units even when a projection is supplied
- where: packages/geom/src/constraints/residuals.ts:250 (writeResiduals)
- scenario: Read an anchor at (0,0) with handles (-10,0) and (10,0.0005) through a view that magnifies both axes fourfold. The reference-frame miss is about 0.002, which exceeds the default tolerance, but checking with the projection still measures about 0.0005 and passes. Checking explicitly transformed points rejects it.
- evidence: read
- severity: low
- size: function
- cause: tangent residual and derivatives omit the slot's map
- confidence: sure

## Conflict extraction can return a larger set than the documented smallest conflict
- where: packages/geom/src/constraints/conflicts.ts:53 (conflictingConstraints)
- scenario: Start with anchors 10 units apart and constraints ordered as length 20, fixed first anchor, fixed second anchor, length 15. Removing length 20 leaves the two fixed anchors in conflict with length 15, so the filter returns those three. The two length requests alone are already a two-member conflict.
- evidence: read
- severity: low
- size: design
- cause: greedy deletion yields inclusion minimality without minimizing cardinality
- confidence: sure

## An edit can activate a broken on-path constraint by creating its missing segment
- where: packages/geom/src/constraints/pathsEdit.ts:206 (constrainPathsEdit)
- scenario: Keep an onPath constraint whose anchor lies on the imaginary chord between the ends of two separate subpaths. Join those ends with a curved bridge using joinSubpathEnds and nonzero tension. The before check accepts the imaginary chord, remapping finds the newly drawn bridge, and the solve moves the constrained anchor or bridge. The constraint failed before the edit because no segment joined its endpoints, so an ordinary edit should skip it.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsCheck.ts
- size: function
- cause: before-edit classification checks residuals without validating segment topology
- confidence: sure

## Files read
packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/groups.ts
packages/geom/src/constraints/index.ts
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
<!-- done: 10 findings, files read: 17 -->
