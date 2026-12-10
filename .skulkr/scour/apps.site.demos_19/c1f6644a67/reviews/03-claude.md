## The rotated-resize demo re-implements core's `movedEdges` edge math instead of calling it
- where: apps/site/demos/rotatedResize/math.ts:65 (computeProposedBounds)
- scenario: the demo says it "matches `computeProposedBounds` in the kit's `resizeAction` invoker", but the kit's version (packages/editing/src/actions/resize/frame.ts:16) now calls `movedEdges` (packages/core/src/interactions/gestures/resizeHandles.ts:185, exported from `@weasel-js/core`). The demo keeps its own copy of the anchor/edge branches. If the kit's edge rule changes, the green "correct" panel keeps showing the old math and still claims to mirror the kit. This is one decision answered in two places.
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: duplicated edge math
- confidence: sure

## The rotated-resize demo's comments point at source paths that no longer exist
- where: apps/site/demos/rotatedResize/math.ts:60, apps/site/demos/rotatedResize/panels.tsx:9 (drawRect comment)
- scenario: math.ts says the math "mirrors `src/interactions/actions/defaults/resize.ts`", and panels.tsx cites `wrapWithPoseRotation` in `src/canvas/poseRotation.ts`. The resize action now lives in `packages/editing/src/actions/resize/frame.ts`. A reader following either pointer finds nothing.
- evidence: read (Grep shows the kit's computeProposedBounds only in packages/editing/src/actions/resize/frame.ts)
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts, apps/site/demos/rotatedResize/panels.tsx
- size: line
- cause: stale doc pointers
- confidence: likely

## A step picked on the solver scrubber is kept as a raw index, so a later pin drag shows an arbitrary step instead of the result
- where: apps/site/demos/pinWarpSolverLab/meshModel.ts:59 (meshModelOf), apps/site/demos/pinWarpSolverLab/SolverPanel.tsx:84 (onChange)
- scenario: scrub to step 5 of a 10-step solve, then drag a pin so the solve has 3 steps (no untangling pass). `meshModelOf` clamps to index 2, so the panel shows 3/3, which looks like the result. Then drag back to a pose with a 10-step solve: the pick is still 5, so the canvas shows a mid-solve step at 6/10 and not the result, though the user never picked it. The pick also changes meaning when the step list changes: index 5 is a different stage and round in a different trace.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshModel.ts (or the lab's display state)
- size: function
- cause: pick stored as index across traces
- confidence: likely

## makeGraph never returns when a size asks for more links than the node pairs allow
- where: apps/site/demos/forceGraph/graph.ts:52 (makeGraph)
- scenario: with `GraphSize` `{ count: 4, links: 7 }`, or any `count < 2` with `links > 0`, the `while (links.length < size.links)` loop rejects every candidate pair forever and the tab hangs. The shipped `GRAPH_SIZES` are well inside the limit, so only a caller passing its own size can reach this.
- evidence: read
- severity: low
- fix: apps/site/demos/forceGraph/graph.ts
- size: line
- cause: unclamped link count
- confidence: sure

## Files read
apps/site/demos/forceGraph/graph.ts
apps/site/demos/forceGraph/overrides.ts
apps/site/demos/pathEditLabScene.ts
apps/site/demos/pathEffectLab.module.css
apps/site/demos/pathEffectLab.tsx
apps/site/demos/pathLab/pathLab.module.css
apps/site/demos/pathLab/pathLab.tsx
apps/site/demos/pinWarpSolverLab/PinWarpSolverLab.module.css
apps/site/demos/pinWarpSolverLab/SolverPanel.tsx
apps/site/demos/pinWarpSolverLab/meshLayer.ts
apps/site/demos/pinWarpSolverLab/meshModel.ts
apps/site/demos/pinWarpSolverLab/presets.ts
apps/site/demos/pinWarpSolverLab/solverTrace.ts
apps/site/demos/rotatedResize/math.ts
apps/site/demos/rotatedResize/panels.tsx
apps/site/demos/score/scoreRoll.ts
apps/site/demos/shapedVisualOrder.ts
apps/site/demos/warpLab.tsx

<!-- done: 4 findings, files read: 18 -->
