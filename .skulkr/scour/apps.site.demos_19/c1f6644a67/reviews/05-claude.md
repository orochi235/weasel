## makeGraph spins forever when a size asks for more links than its nodes have distinct pairs
- where: apps/site/demos/forceGraph/graph.ts:52 (makeGraph)
- scenario: `makeGraph({ count: 5, links: 11, ... }, bounds)`: 5 nodes have only 10 distinct pairs, so the `while (links.length < size.links)` loop never reaches 11, rejects every draw as seen, and hangs the tab. The shipped `GRAPH_SIZES` stay under the limit, but `GraphSize` and `makeGraph` are exported and nothing bounds `links` by `count * (count - 1) / 2`. It should clamp `links` to that number, or throw.
- evidence: read
- severity: low
- size: line
- cause: unbounded rejection-sampling loop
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

<!-- done: 1 findings, files read: 18 -->
