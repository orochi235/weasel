## Skipping an undrawn onPath still blocks convergence
- where: packages/geom/src/constraints/pathConstraints.ts:62 (solvePathConstraints)
- scenario: On an open three-anchor path, put an onPath targeting the nonadjacent endpoints at index 0 and pass skip: [0]. The wrapper still forces converged to false solely because that constraint names an undrawn segment. A skipped constraint can appear in unsatisfied, but should not block convergence.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: undrawn validation bypasses the caller's skip set
- confidence: sure

## Coincidence in a flattened view excuses an unintended world-space collapse
- where: packages/geom/src/constraints/check.ts:58 (meetings)
- scenario: Start with anchors (0,0) and (0,10), impose world horizontal and vertical on their segment, and add a coincidence through the same scale (1,0) on both slots. The coincidence already holds and imposes no Y restriction. The solve shrinks the world segment to a point, but meetings marks the anchors equivalent in every frame and suppresses the collapse failure.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/projection.ts
- size: function
- cause: identical projections are assumed injective
- confidence: sure

## Cubic onPath checking counts the same storage error twice
- where: packages/geom/src/constraints/rounding.ts:35 (storedRounding)
- scenario: Check a horizontal cubic with X coordinates 0, 25, 75, 100 and all four Y coordinates 1000000, plus a constrained point at (50,1000000.125), with Float32 storage and origin (0,0). The nearest point is at t=0.5 and the miss is 0.125. Even the checker's conservative half-epsilon bound on the physical stored coordinates totals about 0.1192 before tolerance. The checker instead grants about 0.2086 and accepts the miss, because each endpoint's rounding enters once through its packed position and again through its handle offset without accounting for the opposite signs.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts
- size: function
- cause: offset and anchor rounding treated as independent
- confidence: sure

## An unrelated edit silently removes an already-broken onPath constraint
- where: packages/geom/src/constraints/remap.ts:94 (remapThrough)
- scenario: Finish a drag on an open four-anchor path with an existing onPath that names segment [0,2]. The before check identifies the missing segment, all four anchors survive the drag, and the edit changes no segments. The constraint vanishes from the returned list, so it cannot appear in unsatisfied as a pre-existing failure. The edit API promises to leave pre-existing failures out of the solve and report them, and the segment-remapping API describes dropping a segment the edit broke.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/pathsEdit.ts
- size: function
- cause: missing original segment is conflated with a segment removed by the edit
- confidence: sure

## Dragging a tangent handle exactly onto its anchor bypasses collapse detection
- where: packages/geom/src/constraints/pathsEdit.ts:238 (constrainPathsEdit)
- scenario: Start with a smooth constrained anchor with opposite handles of length 10. Drag one handle onto the anchor while breaking mirroring, which moveHandleTo in packages/geom/src/paths/anchorEdits.ts permits. The edit still has both handle objects, so the tangent applies, but its residual is zero and collapse detection compares the solver output against the already-collapsed edit. The edit reports that the tangent still holds even though the dragged handle no longer points in any direction.
- evidence: read
- severity: medium
- fix: packages/geom/src/constraints/check.ts, packages/geom/src/constraints/solve.ts
- size: design
- cause: collapse baseline starts after the user edit
- confidence: sure

## Sliding a held anchor overshoots when the same anchor is also a curve endpoint
- where: packages/geom/src/constraints/system.ts:208 (startOnPaths)
- scenario: Start with A=(10,0) and B=(20,0), hold A and lock B. Constrain A as read through an X mirror to lie on the straight segment A–B read in world space. The closest valid edit puts A at (0,0), where its two readings meet. Sliding instead projects the mirrored point (-10,0) onto the original endpoint (10,0) and applies that full correction, moving A to (-10,0). The mirrored point is now inside the moved segment, so the solver accepts the doubled displacement.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: direct slide assumes a segment independent of the moving anchor
- confidence: sure

## An edited tangent can inherit rounding from handles at its old position
- where: packages/geom/src/constraints/rounding.ts:37 (storedRounding)
- scenario: Store a smooth anchor (0,1000000) with horizontal handles of length 10 from origin (0,0). Edit it to (0,0), leave the incoming offset unchanged, and move the outgoing handle to (10,0.1). Finish with the path locked. The tangent miss is about 0.1, well beyond the new coordinates' storage rounding, but the edit can report convergence. A one-anchor constraint always passes the common-translation test, so the checker grants the new, deliberately turned handle the old high-magnitude rounding allowance.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: carried rounding checks anchor translation and ignores handle changes
- confidence: sure

## A sufficiently large failing group can throw while scoring a retry
- where: packages/geom/src/constraints/solve.ts:140 (missOf)
- scenario: Solve a long chain of 200,000 adjacent length constraints on locked anchors, with one incorrect target and a disconnected second group. Each row reads only locked coordinates, so the sparse solve can reach the group retry. Scoring the failed chain spreads one argument per constraint into Math.max and can throw RangeError on V8 instead of returning the failing index.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unbounded spread into a function call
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
