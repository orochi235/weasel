## rotatedResize demo re-implements core's `movedEdges` and cites a resize file and function that no longer exist
- where: apps/site/demos/rotatedResize/math.ts:58 (computeProposedBounds)
- scenario: The demo's anchor-relative edge math (`anchor.x === 'min'` → `nw = width + dx`, …) is a hand copy of `movedEdges` in `packages/core/src/interactions/gestures/resizeHandles.ts:185`, which the kit's resize path now uses (`domains/snap/resizeBox.ts:64`). The header comment says it "mirrors `src/interactions/actions/defaults/resize.ts`" and "matches `computeProposedBounds` in the kit's `resizeAction` invoker"; neither exists in `packages/core/src` (grep finds no `computeProposedBounds`). So the same decision is answered in two places, and the demo, whose job is to show the kit's math, will drift without notice if the kit's edge rules change (for example, a min-size clamp or a flip rule).
- evidence: read
- severity: low
- fix: apps/site/demos/rotatedResize/math.ts
- size: function
- cause: duplicated math, stale citation
- confidence: sure

## The pin-warp mesh layer and model disagree on whether a NaN area ratio counts as turned over
- where: apps/site/demos/pinWarpSolverLab/meshLayer.ts:35 (areaColor)
- scenario: `areaColor` treats any ratio that is not `> 0`, NaN included, as INVERTED, so `meshCommands` leaves that triangle out of every area bin. But the turned-over fill (`ratio[t] <= 0`, meshLayer.ts:89), the ring and heavy outline (`ratio[t] > 0` continue and `<= 0` filter, meshLayer.ts:101 and :107), and the `inverted` count (meshModel.ts:75) all use `<= 0`, which is false for NaN. A solver step that produces a non-finite vertex (a degenerate pin set, or a pin dragged onto another pin's vertex) therefore leaves that triangle with no fill at all, and it is not counted or ringed either. It should be one rule: either inverted everywhere or nowhere.
- evidence: read
- severity: low
- fix: apps/site/demos/pinWarpSolverLab/meshLayer.ts, apps/site/demos/pinWarpSolverLab/meshModel.ts
- size: line
- cause: two predicates for "turned over"
- confidence: likely

## makeGraph loops forever when the requested links exceed the distinct node pairs
- where: apps/site/demos/forceGraph/graph.ts:52 (makeGraph)
- scenario: `while (links.length < size.links)` only accepts distinct, non-self pairs, so a `GraphSize` with `links > count*(count-1)/2`, or `count < 2` with `links > 0`, never terminates and hangs the tab. None of the shipped `GRAPH_SIZES` hit this (24/30, 400/500 and 2000/2500 are all far below the pair count), but the function and its `GraphSize` type are exported with no bound on either.
- evidence: read
- severity: low
- fix: apps/site/demos/forceGraph/graph.ts
- size: line
- cause: unbounded rejection loop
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

<!-- done: 3 findings, files read: 18 -->
