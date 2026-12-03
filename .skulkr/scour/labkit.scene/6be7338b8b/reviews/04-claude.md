## Guide edits on a TrialSceneCanvas cut the saved scene undo history down to what follows the last guide edit
- where: packages/labkit/src/scene/useSceneRulers.tsx:34 (useSceneRulers)
- scenario: An instrument renders `<TrialSceneCanvas rulers>`, the user makes ten scene edits, then drags a guide off a ruler. `trialRulersEntry(rulers, shownNow)` passes no `applyOps` dep, so the rulers' `commit` (`packages/guides/src/rulers/actions.ts:75`) commits the guide op through the canvas's own `applyOps` onto the scene's history. The guide ops (`createAddGuideOp` and the rest in `packages/guides/src/guides/ops.ts`) have no `name`. `sceneTrialHistory.serialize` calls `scene.serializeHistory()`, and the history `snapshot` (`packages/history/src/serialized.ts:116-118`) drops every entry up to and including the last nameless one. So the saved trial keeps no undo for the ten scene edits: after a reload, Undo can't reach them. It should save them. The camera path avoids this by committing guide edits as a named `TRIAL_GUIDES_OP` step that the saved history leaves out on purpose (`trialGuides.ts:54`, `useCameraRulers`). The scene path has no such step.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneRulers.tsx, packages/labkit/src/scene/sceneTrialHistory.ts
- size: function
- cause: nameless guide ops recorded on the persisted scene history
- confidence: likely

## A Reset of a trial whose scene was never edited skips the Reset path, so selection, path edit and useTrialSceneReset listeners stay as they were
- where: packages/labkit/src/scene/useTrialScene.ts:68 (useTrialScene, the `stored` effect)
- scenario: The trial opens with `state.scene === null`. The user changes something the scene history doesn't record: the selection, the open path edit, or the measure lab's picked measurement, which commit 87e53958c1 made reset through `useTrialSceneReset`. Then they press Reset. `resetTrialOp` writes `initialState()`, so `state.scene` is still `null`. In the effect, `stored === known.current` (both `null`), so it returns before the Reset branch. The fresh scene's selection isn't applied, `sceneResetsOf(scene).emit()` never fires, `TrialSceneCanvas` doesn't reopen `defaultPathEdit`, and `useTrialSceneReset` callers aren't told. The same happens after a scene edit is followed by a Reset that already left `state.scene` at `null`, i.e. a second Reset. The Reset is detected only as a change in `state.scene`, while the trial announces every Reset through `onTrialRestart` (`state/trialRestarts.ts`).
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: function
- cause: Reset detected by state diff instead of the trial's restart signal
- confidence: likely

## Restoring a saved scene history that names an op the scene no longer registers throws out of the trial's restore effect
- where: packages/labkit/src/scene/sceneTrialHistory.ts:86 (sceneTrialHistory restore)
- scenario: `restore` calls `scene.restoreHistory(saved.history)` with no options. That is strict (`historyFacade.ts:139-148`, and the engine restore is strict by default), so it throws `HistoryRestoreError` on an op name the scene's op table can't rebuild. A lab whose instrument renames or removes a scene op kind between sessions loads a persisted trial, and the throw escapes `useRestoredHistory`'s effect (`trial/useRestoredHistory.ts:81`) and takes down the trial. It should start that trial with an empty or partial history (`recovery: 'best-effort'` or similar) and keep the restored scene.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/sceneTrialHistory.ts
- size: line
- cause: strict restore of persisted, version-skewed data
- confidence: likely

## A TrialSceneCanvas that unmounts leaves its tool shortcuts on the trial's rail
- where: packages/labkit/src/scene/useSceneToolSlot.ts:43 (useSceneToolSlot)
- scenario: An instrument shows `<TrialSceneCanvas>` in one mode and another view in a second. While mounted, the canvas reports its tools' keys through `slot.setToolShortcuts`, which `useTrialToolSlot` keeps in state. Nothing withdraws them on unmount, so after switching views the rail keeps showing the unmounted canvas's keys in place of each `TrialTool.shortcut`. It should go back to the declared shortcuts.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/useSceneToolSlot.ts, packages/labkit/src/trial/useTrialToolSlot.ts
- size: function
- cause: report with no teardown
- confidence: likely

## Two slot changes before the canvas re-reports can leave the canvas on the first, stale tool
- where: packages/labkit/src/scene/useSceneToolSlot.ts:76 (pushTool)
- scenario: The canvas is on `A`. The slot moves to `B`: `pushTool` sets `asked = 'B'` and calls `setActive('B')`. Before the canvas re-reports, the slot moves back to `A`. `pushTool` compares against the stale `tools.current.active` (still `A`) and returns early, and `asked` keeps `'B'`. The canvas then reports `B`, which clears `asked` as a caught-up request, so the canvas ends on `B` while the slot reads `A`. It should end on `A`. The early return should still have told the canvas to go to `A`, or cleared `asked`, when a request is outstanding.
- evidence: read
- severity: low
- size: line
- cause: early return on a stale `active` while a request is pending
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

<!-- done: 5 findings, files read: 11 -->
