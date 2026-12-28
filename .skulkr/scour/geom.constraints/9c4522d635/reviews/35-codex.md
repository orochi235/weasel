## Skipping an undrawn onPath still fails the path solve
- where: packages/geom/src/constraints/pathConstraints.ts:60 (solvePathConstraints)
- scenario: Pass an onPath between anchors on separate subpaths and its index in opts.skip while solving the remaining constraints → the wrapper reports the undrawn constraint in unsatisfied as expected, but also sets converged to false even when every active constraint holds.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: undrawn diagnostics and convergence share an unconditional failure test
- confidence: sure

## Rounding on one axis can excuse a miss entirely on the other
- where: packages/geom/src/constraints/check.ts:190 (unsatisfiedConstraints)
- scenario: Check a coincident pair at (0, 1000000) and (0.05, 1000000) stored from the zero origin, as in a drawing using large northings → the x residual is 0.05 and the y residual is zero, yet about 0.119 of y rounding allowance makes the pair pass. The x values can incur only about 3e-9 of storage error and the pair should fail.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: residual norm compared to the norm of an axis-specific error budget
- confidence: sure

## Reversing a one-anchor loop loses the order of a link's endpoint projections
- where: packages/geom/src/constraints/remap.ts:95 (remapThrough)
- scenario: Link a probe to a one-anchor cubic loop, listing the loop path twice so its start and end use distinct projections. Reverse the loop with a tracked edit → the in and out controls exchange roles, but both remapped endpoint indices are the same, so flipped is false. The solve reads the reversed controls through the old endpoint maps, changing the curve in the reference view and potentially moving the probe even though the edit only reversed the loop.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: endpoint identity used to infer orientation
- confidence: sure

## A coincidence in a flattened view exempts an unintended world collapse
- where: packages/geom/src/constraints/check.ts:58 (meetings)
- scenario: Solve horizontal and vertical on a world segment from (0, 0) to (10, 0), plus coincidence of its endpoints through the same projection with scale (0, 1). The projected coincidence already holds and has no requirement along world x, but the checker treats these anchors as world-joined. The solve can collapse the segment and report success, although the two direction constraints hold only by that collapse.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: treating equal non-invertible projections as world equality
- confidence: sure

## A rebased edit borrows rounding from the old origin at an unchanged endpoint
- where: packages/geom/src/constraints/pathsEdit.ts:237 (constrainPathsEdit)
- scenario: A horizontal edge from (0, 1000000) to (10, 1000000) starts stored from zero. Rebase it to an origin of (0, 1000000), move only the second endpoint to (15, 1000000.05), and lock the result. The horizontal constraint passes because the unchanged first endpoint supplies about 0.06 of slack from the old origin, although its new stored y offset is zero. The second endpoint's x move rules out using the shared-translation allowance, and the stored edge should be reported as failing.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: choosing storage origin by world-position equality
- confidence: sure

## A chain of translated coincidences misses an intended world meeting
- where: packages/geom/src/constraints/check.ts:60 (meetings)
- scenario: Start with A=(0, 0), B=(10, 0), C=(2, 0). Require A in world coordinates to meet B read 10 units left, and B in world coordinates to meet C read 10 units right. Also require A–C to be horizontal. The two coincidences imply A=C in world coordinates, but the graph leaves the translated and world readings of B disconnected, so the solve reports the intended A–C join as a collapse of the horizontal segment.
- evidence: read
- severity: low
- fix: same file
- size: design
- cause: no composition of translated equality across readings of the same anchor
- confidence: sure

## An onPath link follows the part of a segment that a corner cuts away
- where: packages/geom/src/constraints/pathConstraints.ts:51 (solvePathConstraints)
- scenario: Give the corner at (100, 0) on the polyline (0, 0) → (100, 0) → (100, 100) a bevel of 10 units. Hold a probe at (98, 0) on the first segment with onPath. The solve and the stored-path checker accept the probe on the bare segment, although the drawn segment ends at (90, 0) and the bevel leaves the probe off the outline.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsCheck.ts, packages/geom/src/constraints/pathsEdit.ts
- size: design
- cause: onPath uses bare anchor geometry for the drawn segment
- confidence: sure

## Link solving and stored-path checking disagree on a segment across repeated path entries
- where: packages/geom/src/constraints/pathsEdit.ts:159 (numbered)
- scenario: Give constrainPathsEdit a two-anchor line from (0, 0) to (10, 0) and a separate probe at (5, 0). Use link.paths [0, 0, 1] and onPath with anchor 4 and segment [0, 3]. The edit solver maps the two occurrences of the line to one item, accepts its segment, and returns the same link satisfied. Checking those link paths in their declared order with unsatisfiedPathConstraints rejects [0, 3] because the two endpoint slots belong to separate path entries. The same saved link receives different validity decisions before and after a commit.
- evidence: read
- severity: low
- fix: packages/geom/src/constraints/pathsCheck.ts, packages/geom/src/constraints/orient.ts
- size: design
- cause: topology checked after merging path occurrences on only one path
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

<!-- done: 8 findings, files read: 18 -->
