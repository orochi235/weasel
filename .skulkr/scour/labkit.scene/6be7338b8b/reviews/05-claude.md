## A scene trial's saved history keeps guide and layer-list steps, so reloading it throws on restore
- where: packages/labkit/src/scene/sceneTrialHistory.ts:72 (sceneTrialHistory serialize / restore)
- scenario: A `TrialSceneCanvas` trial with `rulers` and `undo`: the user places a guide. `useTrialGuides.commit` snapshots `'guides.change'` with a `TRIAL_GUIDES_OP` step, and `useTrialSnapshot` hands it to `own.record` (useTrialSnapshot.ts:119), so it lands on `scene.history` via `recordEntry`. `serialize` returns `scene.serializeHistory()` whole. The trial's own path strips these steps (`savedTrialHistory` → `withoutSessionSteps`, savedUndo.ts:33), but nothing strips them from `undo.own`. On reload, `restore` calls `scene.restoreHistory(saved.history)` with no options. `TRIAL_GUIDES_OP` is neither a registered kind on the scene nor in its op registry, so it stays unresolved, and the default strict recovery throws `HistoryRestoreError` (history/restore.ts:136) out of `useHeldOwnHistory`'s effect. The trial's whole undo history is lost, or the error escapes. Expected: session steps (`TRIAL_GUIDES_OP`, `TRIAL_LAYERS_OP`) are left out of the saved scene history, as they are for the trial's own history. `TRIAL_LAYERS_OP` steps from a layer list do the same.
- evidence: read
- severity: high
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/state/savedUndo.ts (export the session-step filter)
- size: function
- cause: session-op filter applied only on the trial-history path
- confidence: likely

## Reset fires no scene reset when the trial has no scene edit yet, so `useTrialSceneReset` handlers and the path-edit reopen never run
- where: packages/labkit/src/scene/useTrialScene.ts:63 (useTrialScene, load effect)
- scenario: The trial opens fresh (`state.scene` is `null`), or a Reset has just put it back to `null`. The user then does only things the scene's history doesn't record: picks a measurement in the measure lab, opens another path edit, changes the selection. Then they press Reset. `state.scene` is still `null`, so `stored === known.current` and the effect returns at once. `sceneResetsOf(scene).emit()` never fires, the measure lab keeps its picked measurement and draft, `TrialSceneCanvas` doesn't reopen `defaultPathEdit`, and the fresh scene's selection isn't applied. Expected: a Reset after a Reset, or before the first edit, still resets what sits beside the scene. The trigger should come from the trial's Reset itself, not from `state.scene` changing value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts, packages/labkit/src/scene/sceneResets.ts (and the trial's Reset path that would signal it)
- size: design
- cause: Reset detected from a state value change, not from a Reset event
- confidence: likely

## A Reset or another tab's write during an open edit or journal throws out of a React effect
- where: packages/labkit/src/scene/useTrialScene.ts:66 (useTrialScene, load effect)
- scenario: The user is mid-edit on the scene (an open journal, e.g. a live text or path edit not yet committed) when Reset is pressed, or another tab writes this trial. The effect calls `scene.loadState(...)`, and `refuseLoadMidEdit` (core/scene/scene.ts:117) throws "cannot loadState while a journal is open". Nothing catches it in the effect, so the trial's error boundary takes it, or the load is lost. Expected: close the edit (cancel or commit the journal) before loading, or defer the load until it closes.
- evidence: read
- severity: low
- size: function
- cause: loadState called without settling an open edit first
- confidence: likely

## Files read
packages/labkit/src/scene/TrialSceneCanvas.less
packages/labkit/src/scene/TrialSceneCanvas.stories.tsx
packages/labkit/src/scene/TrialSceneCanvas.tsx
packages/labkit/src/scene/index.ts
packages/labkit/src/scene/sceneResets.ts
packages/labkit/src/scene/sceneTrialHistory.ts
packages/labkit/src/scene/useSceneCamera.ts
packages/labkit/src/scene/useSceneRulers.tsx
packages/labkit/src/scene/useSceneToolSlot.ts
packages/labkit/src/scene/useTrialScene.ts
packages/labkit/src/scene/useTrialSceneReset.ts

<!-- done: 3 findings, files read: 11 -->
