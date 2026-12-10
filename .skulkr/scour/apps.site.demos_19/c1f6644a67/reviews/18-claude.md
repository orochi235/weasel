# Findings: apps.site.demos.part6_3

No defect I would defend to a fixer. Traced and cleared, for the record:

- `forceGraph/graph.ts` `makeGraph`: pair key `min*count+max` is unique; the in-order fill finishes under a repeating random; the RangeError guard covers count 0/1.
- `forceGraph/overrides.ts`: stale overrides of removed nodes are cleared by `ForceGraphDemo.regenerate` (`scene.overrides.clearAll()` before `removeMany`); after a bake, `has(id, entry)` is false and the entry is set again.
- `rotatedResize/math.ts`: `RECT_POSE_DESCRIPTOR.remapBounds` spreads `p`, so the orange descriptor keeps `rotation`, `id` and `color`; the `R(-θ)` projection and fixed-corner correction match the doc; `median3` is correct.
- `pinWarpSolverLab/solverTrace.ts`: `WarpPin` is only `{from, to}` and `PinWarp` carries no other settings, so the cache key is complete.
- `pinWarpSolverLab/SolverPanel.tsx` `same`: comparing stages without rounds is enough, since equal stage sequences imply equal rounds.
- `score/scoreRoll.ts`: `maxOf` over no notes gives `-Infinity`, and `Math.max(0, …)` turns that into 0.
- `pathLab/pathLab.tsx` `OpeningSteps`: `useActionsRegistry` is a plain context read of a stable registry, so the steps run once.
- `warpLab.tsx`: `useTrialConfigChange` does not run on undo, redo or Reset (labkit doc), so triggering `configureWarp` there does not break redo.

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
