## Skipping an undrawn onPath still prevents convergence
- where: packages/geom/src/constraints/pathConstraints.ts:54 (solvePathConstraints)
- scenario: On a three-anchor open path, pass an onPath naming the first and last anchors as its segment, with its index in options.skip. The wrapper correctly reports the index in unsatisfied, but forces converged false even though there are no active constraints. The inherited convergence contract excludes skipped constraints.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: undrawn constraints collected without respecting skip
- confidence: sure

## Reversing a one-anchor loop leaves its onPath endpoint maps attached to the wrong controls
- where: packages/geom/src/constraints/remap.ts:95 (remapThrough)
- scenario: Link a probe to a one-anchor cubic loop, listing the loop path twice with different projections and naming its start and end through different entries. Reverse the loop with tracked origins. Its in and out controls exchange roles, but both entries in the remapped segment still have the same global anchor index. The equality test keeps slot order, so the link measures a different projected curve after a geometry-preserving reversal and can move the probe or mark the link unsatisfied. The endpoint slots should exchange along with the controls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reversal inferred from endpoint indices that are identical on a self-loop
- confidence: sure

## The edit solver accepts an onPath link that the path checker says names no segment
- where: packages/geom/src/constraints/pathsEdit.ts:160 (numbered)
- scenario: Pass a probe and a two-anchor line as items. Use a link with paths [0, 1, 1], probe anchor 0 and segment [1, 4], with the two line entries representing two views. The edit solver resolves the pair to the first and second anchors of the same line, accepts it as a segment and can return satisfied. Checking the same link over the paths in link order rejects it because one endpoint is in each occurrence of the line. The same link should have the same segment validity when edited or checked.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathsCheck.ts
- size: design
- cause: the edit solver merges repeated path entries before segment validation
- confidence: sure

## Rounding on one axis can hide a coincidence error entirely on the other axis
- where: packages/geom/src/constraints/check.ts:190 (unsatisfiedConstraints)
- scenario: With float32 storage relative to zero, check coincidence between (0, 32768) and (0.003, 32768), with the latter x stored as float32. The y residual is zero, but the y rounding allowance is about 0.0039 and is added to the residual norm's tolerance. The checker accepts a 0.003 x miss even though the x coordinates have negligible rounding and the miss exceeds the 0.001 tolerance.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the norm of the allowance is used as an isotropic tolerance
- confidence: sure

## A flattened coincidence can excuse collapse in world space
- where: packages/geom/src/constraints/check.ts:58 (meetings)
- scenario: Start with two anchors (0, 0) and (10, 0). Require coincidence as seen through the same projection with scale (0, 1) on both anchors, and require the pair to be horizontal and vertical in world space. The projected coincidence only joins their y readings. The solve shrinks the world segment to a point, but the collapse check treats the projected coincidence as an intended world join and can report convergence. It should flag the collapse of the world segment.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: equal projection keys are treated as proof of world coincidence even for non-injective maps
- confidence: sure

## The float32 checker ignores storage rounding for fixed anchors
- where: packages/geom/src/constraints/check.ts:176 (unsatisfiedConstraints)
- scenario: Use the documented reference option to pin an anchor to x = 32768.0015, y = 0, and check its float32-stored position (32768, 0) with float32 enabled and origin zero. The anchor is at the nearest representable position, but the fixed branch rejects the 0.0015 miss at the bare 0.001 tolerance. It should allow the storage rounding as it does for other positional constraints.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed-reference check bypasses storage rounding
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

<!-- done: 6 findings, files read: 18 -->
