## usePathEditTrial's path-edit host is never reset, so Reset does not reopen path edit as its doc promises
- where: apps/site/demos/pathEditLabScene.ts:47 (usePathEditTrial)
- scenario: open any path-edit lab (AnchorSelectLab, HandleLockLab, FairingLab, …), leave path edit (the host's `setEditingId(null)`, e.g. Escape or clicking off) or select some anchors, then press the trial's Reset. `useTrialScene` reloads the scene and reselects `LAB_PATH_ID`, but the host made once by `useState(() => createPathEditHost({ id: LAB_PATH_ID }))` keeps `id === null` and its old anchor set, so the reset trial opens with the path selected but not in path edit (or with stale anchors selected). The docstring says "a Reset reopens the same path". labkit provides `useTrialSceneReset(scene, onReset)` for exactly this ("so state kept beside the scene can return to how the trial opened"); MeasureLabDemo uses it, this hook does not.
- evidence: read (createPathEditHost keeps `let id`/`anchors` in closure; useTrialScene only reloads the scene)
- severity: medium
- fix: apps/site/demos/pathEditLabScene.ts
- size: line
- cause: host state not tied to trial Reset
- confidence: likely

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
