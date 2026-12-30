## Tracked edits drop constraints on surviving implicit subpath starts

- where: packages/geom/src/constraints/pathConstraints.ts:117 (anchorsBefore)
- scenario: Import `M0 0 L10 0 Z L20 0` and fix the start of the second subpath, anchor 2. Make a tracked drag of that start to an empty location. The command stream never stored anchor 2, so tracking can only mark its replacement as made from the earlier pen position. anchorsBefore rejects that origin and remapping drops the fixed constraint. The drag should restore the surviving fixed anchor to its starting position.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorOrigins.ts, packages/geom/src/paths/anchorSources.ts
- size: design
- cause: point provenance cannot identify surviving implicit anchors
- confidence: sure

## A tangent viewed through a flattened axis cannot recover from equal handles pointing the same way

- where: packages/geom/src/constraints/unfold.ts:125 (displacedStart)
- scenario: Solve a tangent at (0, 0) with both handles at (10, 0), through a view with scale (1, 0). The only effective handle derivatives are the two identical x derivatives, so each step keeps the handle offsets equal and can only shrink them. Collapse is rejected. There is no segment for the turn restart, and the displacement restart moves only the anchor, preserving both offsets. The solve fails although putting one handle at (-10, 0) satisfies the tangent at full length.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/solve.ts
- size: design
- cause: restarts never perturb tangent handle offsets
- confidence: sure

## Writing a handle onto the unused side of an open endpoint silently drops it

- where: packages/geom/src/constraints/pathConstraints.ts:88 (withAnchorPoints)
- scenario: Read an open two-anchor path with pathAnchorPoints, then pass the original points and a copy with a new inHandle on the first anchor into withAnchorPoints. The function accepts the handle and reports the changed path, but reading it back gives the first anchor no inHandle because there is no incoming segment to serialize it on. An outHandle on the last anchor has the same issue. The documented write contract needs to represent or explicitly reject these edits.
- evidence: read
- severity: low
- size: design
- cause: the write API accepts handles the path topology cannot store
- confidence: sure

## Solving can erase a tangent's required handle when it writes a closed path back

- where: packages/geom/src/constraints/pathConstraints.ts:69 (solvePathConstraints)
- scenario: Solve `M0 0 C3 5 7 5 10 0 C10 0 0 0 0 0 Z` with a tangent on anchor 0 and a fixed constraint returning anchor 1 to (0, 0). The tangent starts with a zero-length incoming handle and holds. It still holds in the solver's point vector after the move. Once the two anchors meet, the closing cubic has both controls at the shared point. Decoding treats that cubic as a spelled-out straight closing edge and discards its controls. The returned path now lacks anchor 0's incoming handle and fails unsatisfiedPathConstraints even though solvePathConstraints reported convergence. This is loss of handle presence at exact integer coordinates, outside the float32 rounding allowance.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts, packages/geom/src/paths/anchors.ts, packages/geom/src/paths/anchorWrite.ts
- size: design
- cause: serialization conflates authored zero-length closing controls with the straight-edge marker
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
