## Path-edit lab Reset does not reopen the path or clear its anchor selection, despite the doc promising it
- where: apps/site/demos/pathEditLabScene.ts:50 (usePathEditTrial)
- scenario: In any path-edit lab (HandleLockLab, FairingLab, …) the user leaves path edit (Escape / click away, which calls `pathEdit.setEditingId(null)`), or selects some anchors, then presses Reset. `useTrialScene` reloads into the same `Scene` without remounting (labkit `useTrialScene.ts:19-23`), so the `useState`-held host keeps `id === null` and its old anchor set. The lab comes back with the path not in edit and, for anchors, indices from the pre-Reset path that may not exist on the reset path. The docstring says "the host is the trial's for its life, so a Reset reopens the same path"; it should reopen `LAB_PATH_ID` with no anchors. labkit ships `useTrialSceneReset(scene, onReset)` for exactly this state-beside-the-scene case and it is not used.
- evidence: read
- severity: medium
- fix: apps/site/demos/pathEditLabScene.ts
- size: function
- cause: host state outside the trial's reset path
- confidence: likely

## OpeningSteps never rerun on Reset, so the anchor labs' opening selection is lost after a Reset
- where: apps/site/demos/pathLab/pathLab.tsx:16 (OpeningSteps)
- scenario: AddExtremesLab and AnchorSelectLab open with `selectEveryNthAnchor` run once on mount. Reset reloads the same scene without remounting the trial, `actions` is unchanged, so the effect does not run again; the trial resets to a state that is not the one it opened on (no anchors selected, or stale ones per the finding above). The doc calls the steps "the lab's opening state". Should rerun on `useTrialSceneReset`.
- evidence: read
- severity: low
- fix: apps/site/demos/pathLab/pathLab.tsx, apps/site/demos/AddExtremesLabDemo.tsx, apps/site/demos/AnchorSelectLabDemo.tsx
- size: function
- cause: mount-only effect for reset-able state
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

<!-- done: 2 findings, files read: 18 -->
