## An explicitly skipped undrawn onPath still prevents convergence
- where: packages/geom/src/constraints/pathConstraints.ts:60 (solvePathConstraints)
- scenario: Leave an existing onPath in the constraint list after its segment is split and pass its index in skip. The wrapper correctly leaves it out and reports it in unsatisfied, but it also forces converged false even when every unskipped constraint holds. The inherited result contract judges convergence over the unskipped constraints.
- evidence: read
- severity: medium
- size: line
- cause: undrawn indices bypass the explicit skip check
- confidence: sure

## Coincidence through a flattened axis excuses a world-space collapse
- where: packages/geom/src/constraints/check.ts:58 (meetings)
- scenario: Start with anchors at (0, 0) and (10, 0), a world-space horizontal and vertical on their segment, and a coincidence that reads both anchors through the same projection with scale (0, 1). The coincidence already holds and only requires equal y. Horizontal and vertical can both hold only by collapsing the segment in the world. The collapse check accepts the result because matching projection keys merge the anchors in the world, even though that projection discards x.
- evidence: read
- severity: medium
- size: function
- cause: matching projections are assumed to be invertible
- confidence: sure

## Re-encoding a tangent can make the edit solver use the wrong storage origin for its handles
- where: packages/geom/src/constraints/pathsEdit.ts:237 (constrainPathsEdit)
- scenario: Use two cubics that meet at (10, 1000000) with incoming control (0, 999999.98) and outgoing control (30, 1000000.04). Store the original relative to (0, 1000000), then re-encode the same geometry relative to (0, 0) and pass the new path as a locked edit. The incoming control rounds to y=1000000 and the outgoing one to y=1000000.0625. The shared anchor stays exactly where it was. The standalone stored-path check allows the handle rounding, but the edit solver sizes handle rounding from the previous origin because the anchor did not move, and reports a broken tangent.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/rounding.ts
- size: design
- cause: anchor equality selects the storage origin for the anchor and its controls together
- confidence: sure

## Reversing a subpath can mark an untouched tangent handle as edited
- where: packages/geom/src/constraints/pathsEdit.ts:242 (constrainPathsEdit)
- scenario: In one tracked edit reverse a cubic subpath and rotate just one handle at a smooth anchor, using unequal handle lengths so their old sides can be distinguished. The outgoing handle after reversal came from the incoming side before it, and vice versa. The held-handle check compares both against the old handles on the same sides and holds both. A tangent solve then has to release the edited handle along with the untouched one, although turning only the untouched handle could preserve the user's edit exactly.
- evidence: read
- severity: medium
- size: function
- cause: same-side reference comparison ignores tracked reversal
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

<!-- done: 4 findings, files read: 18 -->
