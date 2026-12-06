## A constraint that references a hole in the points array throws
- where: packages/geom/src/constraints/points.ts:36 (constraintApplies)
- scenario: Pass a sparse points array of length two with only index 0 assigned, and check a fixed constraint on index 1. The bounds check passes and finite(undefined) returns true, then reading inHandle throws. The anchor does not exist and should be reported as inapplicable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: optional-handle validator also accepts absent anchors
- confidence: sure

## An ordered chain of joins can overflow the call stack during collapse checking
- where: packages/geom/src/constraints/check.ts:33 (joinedBy)
- scenario: Supply a long chain of already satisfied coincident constraints [0,1], [1,2], and so on, followed by a horizontal constraint spanning the first and last anchors. The unions produce a parent chain, and checking whether the horizontal endpoints are joined recursively traverses the entire chain before compressing it. A sufficiently large imported constraint graph throws instead of returning a solve result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive lookup in an unbalanced union-find
- confidence: sure

## A constraint on a one-anchor cubic loop is dropped on the next edit
- where: packages/geom/src/constraints/pathConstraints.ts:131 (segmentBetween)
- scenario: Build a closed subpath with M(0,0), C(10,0 10,10 0,0), Z and put an anchor in a separate subpath at the cubic midpoint. The closing cubic folds to one anchor with two handles, so the onPath segment is [0,0]. segmentBetween returns null solely because the subpath has one anchor, and constrainPathsEdit drops the constraint even if the cubic survives the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: closing-edge detection excludes curved self-loops
- confidence: sure

## Moving a closing curve onto the first anchor can change the path's anchor numbering
- where: packages/geom/src/constraints/pathConstraints.ts:65 (withAnchorPoints)
- scenario: Solve a closed subpath made from a move to (0,0), a cubic ending at (10,0), and Z. Fix both anchors with reference positions of (0,0) and require them to coincide. The rebuilt path's reader folds the last cubic anchor into the first. The returned points still have two anchors and the coincidence constraint still references anchor 1, which the returned path no longer has.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchors.ts
- size: design
- cause: rebuilding geometry can implicitly merge anchor identities
- confidence: sure

## An unchanged float32 path can fail constraints accepted before the edit
- where: packages/geom/src/constraints/pathsEdit.ts:188 (constrainPathsEdit)
- scenario: At x=100000, put two anchors 10 units apart, fix both, and constrain their length to 10.003. Pass the same path as before and after. The pre-edit float32 check accepts the rounding gap, but neither endpoint can move and the solver judges the gap against 0.001. The same geometry comes back unconverged with its length marked unsatisfied.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts, packages/geom/src/constraints/check.ts
- size: function
- cause: pre-edit and post-edit checks use different precision rules
- confidence: sure

## A point can get stuck at the end of a straight on-path segment
- where: packages/geom/src/constraints/residuals.ts:89 (onPathRows)
- scenario: Fix handle-free endpoints at (0,0) and (10,0). Start a third anchor at (0,0), constrain it onto that segment, and give it a length of 5 to the right endpoint. The nearest parameter starts at zero and the duplicated cubic controls give it a zero derivative there. The parameter stays at zero while the anchor settles near x=2.5, although x=5 satisfies both constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: function
- cause: straight segments use a parameterization with stationary endpoints
- confidence: sure

## A collapsed segment cannot regain length along the axis it is constrained to
- where: packages/geom/src/constraints/residuals.ts:143 (lengthOf)
- scenario: Start two anchors at (0,0), fix one, and give the segment a vertical constraint and a length of 10. The fallback length derivative opens the segment only on x. Verticality pulls back on x and every Jacobian keeps y unchanged, so the solve fails although moving the free anchor to (0,10) satisfies both constraints.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: a fixed fallback search direction at a singular segment
- confidence: sure

## Small segments can collapse to satisfy contradictory axis constraints
- where: packages/geom/src/constraints/check.ts:68 (collapsedBy)
- scenario: Apply horizontal and vertical to a segment from (0,0) to (0.005,0) without a join constraint. Both residuals can reach zero by merging the anchors. The collapse check ignores the original length because it is below 0.01 and the solver reports success even though the collapse erased a segment whose starting length exceeded the satisfaction tolerance.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: collapse detection's starting-length cutoff exceeds the satisfaction tolerance tenfold
- confidence: sure

## Splitting one side of a two-anchor loop retargets its on-path constraint to the other side
- where: packages/geom/src/constraints/pathsEdit.ts:166 (constrainPathsEdit)
- scenario: On a closed two-cubic lens, constrain a separate anchor onto the upper cubic from anchor 0 to anchor 1. Insert an anchor inside that cubic with tracked origins. The original endpoints still share the lower cubic in the opposite direction, so segmentBetween returns it and the solve pulls the constrained anchor onto the lower cubic instead of dropping the constraint on the split segment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment lookup falls back to the reverse edge after a split
- confidence: sure

## Writing anchor points silently ignores added or removed handles
- where: packages/geom/src/constraints/pathConstraints.ts:69 (withAnchorPoints)
- scenario: Call the exported helper with a two-anchor straight path and target points that add an out handle above the first anchor. The move is detected but the handle assignment requires an existing out handle, so the returned segment stays straight. Removing an existing handle by omitting it from the target is silently ignored for the same reason.
- evidence: read
- severity: low
- fix:
- size: line
- cause: handle updates require the handle to exist in both inputs
- confidence: sure

## Files read

packages/geom/src/constraints/check.ts
packages/geom/src/constraints/conflicts.ts
packages/geom/src/constraints/index.ts
packages/geom/src/constraints/pathConstraints.ts
packages/geom/src/constraints/pathsEdit.ts
packages/geom/src/constraints/points.ts
packages/geom/src/constraints/residuals.ts
packages/geom/src/constraints/solve.ts
packages/geom/src/constraints/sparse.ts
packages/geom/src/constraints/types.ts

<!-- done: 10 findings, files read: 10 -->
