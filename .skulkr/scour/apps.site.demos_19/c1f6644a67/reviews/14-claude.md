# Findings: apps.site.demos.part6_3

No defects found that I would defend to a fixer. I checked these candidates and rejected them:

- `forceGraph/overrides.ts`: the per-scene `entriesOf` map keeps entries for ids that a smaller regenerated graph no longer has. It is bounded by the largest `GRAPH_SIZES` count, and `ForceGraphDemo.regenerate` calls `overrides.clearAll()` itself, so no stale override reaches the scene.
- `rotatedResize/math.ts`: `NO_PROJECTION_DESCRIPTOR` spreads `RECT_POSE_DESCRIPTOR`, whose `remapBounds` spreads `...p`, so rotation, id and color survive. `computeProposedBounds` and the fixed-corner correction match `movedEdges` and `fixedCornerOf` in core.
- `pinWarpSolverLab/solverTrace.ts`: `pinWarpSolve` solves fresh on every call (only the rig is cached), so the `trace` callback always fires and the trace is never empty on a cache hit.
- `pinWarpSolverLab/meshModel.ts`: the `outlineOf` edge successor index and the edge key are correct, and the signed-area ratio is consistent because both areas are taken in the same local frame.
- `shapedVisualOrder.ts`: when a run of the other direction spans several strings, its order comes out right for both LTR and RTL lines.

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

<!-- done: 0 findings, files read: 18 -->
