# Findings: apps.site.demos.part6_3

No defects I would defend to a fixer. Checked and cleared:

- `shapedVisualOrder.ts` against `shape`'s contract (`packages/text-shaping/src/shaper.ts:50`: logical order, a cluster's glyphs left to right) — consistent.
- `rotatedResize/math.ts` `NO_PROJECTION_DESCRIPTOR`: `RECT_POSE_DESCRIPTOR.remapBounds` spreads the pose, so rotation, id and color survive.
- `forceGraph/overrides.ts`: `ForceGraphDemo.regenerate` clears overrides before swapping nodes; the per-scene entry map is bounded by the largest graph size (2000).
- `pathEffectLab.tsx` / `warpLab.tsx`: `useTrialConfigChange` does not run on undo, redo or Reset (`packages/labkit/src/trial/trialConfigChange.ts:18`), so the triggered edits do not record stray undo steps.
- `scoreRoll.ts`: an empty or all-silent bar gives `level` 0 rather than NaN.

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
