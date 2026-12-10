# Findings: apps.site.demos.part6_3

No defects found that I would defend to a fixer. These candidates were checked and ruled out:

- `forceGraph/overrides.ts` keeps an entry per node id after a regenerate shrinks the graph. The map is bounded by the largest `GRAPH_SIZES` count, and the next sync reuses entries for ids that come back, so nothing leaks without bound.
- `rotatedResize/math.ts` `runResize` matches `pinFixedCorner` in `packages/editing/src/actions/resize/frame.ts`. `fixedCornerOf`, `movedEdges` and `cornerResizeHandles` all take `Bounds`, and a `Rect` satisfies that.
- `score/scoreRoll.ts`: when `notes` is empty, `maxOf` returns `-Infinity` and `Math.max(0, …)` turns it into 0. The note loop is empty in that case, so nothing is drawn wrong.
- `warpLab.tsx` and `pathEffectLab.tsx`: `useTrialConfigChange` does not run on undo, redo or Reset (see `packages/labkit/src/trial/trialConfigChange.ts`), so re-triggering on those does not clear the redo stack.
- `pinWarpSolverLab/solverTrace.ts`: the cache key covers every pin's `from` and `to`. `pinWarpSolve` takes no other per-warp option, so the trace's last step is the result `pinWarpMap` warps by.
- `pathLab/pathLab.tsx` `OpeningSteps` runs twice under StrictMode. The steps it is given (`selectEveryNthAnchor`) give the same result when run twice.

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
