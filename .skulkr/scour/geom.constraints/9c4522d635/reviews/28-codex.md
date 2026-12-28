## Path solving accepts an onPath constraint on an undrawn segment
- where: packages/geom/src/constraints/pathConstraints.ts:48 (solvePathConstraints)
- scenario: Solve an onPath constraint joining anchors 0 and 2 of an open three-anchor polyline, with the constrained anchor at 1. The point solver uses the direct 0-to-2 chord and may move anchor 1 onto it and report convergence. The stored-path checker rejects the same constraint because the path has no 0-to-2 segment.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsCheck.ts
- size: function
- cause: path solve bypasses topology validation
- confidence: sure

## An invalid replacement constraint can leave the edit marked converged
- where: packages/geom/src/constraints/pathsEdit.ts:283 (constrainPathsEdit)
- scenario: Replace the constraints of a two-anchor path with a list containing a fixed constraint on anchor 2, for example from a list saved before an anchor was deleted. The item returns that constraint in unsatisfied, but the solve sees no constraint at that index and the edit reports converged. A replacement explicitly requires every constraint in its list to hold.
- evidence: read
- severity: medium
- size: function
- cause: replacement misfits excluded from convergence
- confidence: sure

## A reversed onPath pair is checked against the wrong Bézier
- where: packages/geom/src/constraints/pathsCheck.ts:30 (fitsIn), packages/geom/src/constraints/residuals.ts:50 (segmentCubic)
- scenario: Use an open segment from anchor 0 at (0,0) to anchor 1 at (10,0), with handles (0,10) and (10,10), and an anchor at (5,7.5). The checker accepts [1,0] as naming a real segment, then measures the anchor against a flat chord because anchor 1 has no out handle and anchor 0 has no in handle. The anchor is exactly on the drawn segment. The same mismatch can mark a link broken before constrainPathsEdit normalizes its direction.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathConstraints.ts, packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: topology checks both directions but residuals use supplied direction
- confidence: sure

## The solver stalls at the start of a folded cubic despite a reachable solution
- where: packages/geom/src/constraints/residuals.ts:125 (paramSpeed)
- scenario: Lock the two anchors of a cubic with controls (0,0), (0,0), (-8,0), (24,0). Start a free anchor at (0,0), constrain it to the cubic, and require it to coincide with a locked point at (4,0). The exact nearest parameter starts at 0. Its derivative is zero and the fallback also returns zero because the cubic revisits (0,0) at t=0.5. Every solver step leaves t at 0 and the position stalls at the compromise x=2. The cubic reaches x=4 between t=0.5 and t=1 with both ends unchanged.
- evidence: read
- severity: medium
- size: function
- cause: stationary parameter fallback samples one potentially identical point
- confidence: sure

## Storage slack can hide a permanent gap between two views of the same anchor
- where: packages/geom/src/constraints/check.ts:177 (unsatisfiedConstraints)
- scenario: Use a coincident link through two views of the same path as supported by PathLink.paths. Name the same anchor in both views, using unit scales and an x-offset difference of 0.05. Store its x-coordinate at 1000000 relative to origin 0. The gap is always 0.05 because both slots read the same stored number, but the float32 check adds two rounding allowances of about 0.06 each and reports that it holds. The Jacobian entries for the stored coordinate cancel exactly.
- evidence: read
- severity: medium
- size: function
- cause: rounding adds absolute derivatives before combining shared coordinates
- confidence: sure

## A tangent constraint ignores the reference frame supplied for it
- where: packages/geom/src/constraints/residuals.ts:251 (writeResiduals)
- scenario: Check a tangent anchor at (0,0) with handles (-10,0) and (10,0.0005), using a projection that leaves x unchanged and scales y by 10. The world-space residual is about 0.0005 and passes. The same handle geometry supplied directly in the reference frame has residual about 0.005 and fails. The projection option promises that every constraint except fixed is measured in the supplied view.
- evidence: read
- severity: low
- size: function
- cause: tangent rows bypass the projection and its derivative
- confidence: sure

## Removing one handle of a cubic puts it back on the next read
- where: packages/geom/src/constraints/pathConstraints.ts:64 (withAnchorPoints)
- scenario: Read the anchors of a cubic with pathAnchorPoints and pass them to withAnchorPoints with the end anchor's inHandle omitted and the start anchor's outHandle retained. The writer must serialize the segment as a cubic and fills its second control with the end anchor itself. Reading the result gives the end anchor an inHandle again, which also makes constraintApplies accept a tangent there if it has an outHandle. The function promises that a handle left out is removed.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/anchorWrite.ts, packages/geom/src/paths/anchors.ts
- size: design
- cause: path encoding loses the distinction between absent and coincident controls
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

<!-- done: 7 findings, files read: 17 -->
