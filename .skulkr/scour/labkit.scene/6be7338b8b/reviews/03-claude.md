## A scene trial's saved history keeps guide and layer-list steps, so reloading it throws in strict restore
- where: packages/labkit/src/scene/sceneTrialHistory.ts:72 (sceneTrialHistory.serialize / restore)
- scenario: a `TrialSceneCanvas` with `rulers`; turn guides on and drag a guide off a ruler. That guide step is a `TRIAL_GUIDES_OP` op recorded onto the scene's stack through `record` (the TrialSceneCanvas doc says guide edits are steps of the scene's history). `serialize` writes `scene.serializeHistory()` as it is, and `opToSerial` keeps any op with a `name`, so the step is saved. On reload (or another tab's write), `restore` calls `scene.restoreHistory(saved.history)` with the default strict recovery. The scene only registers `TRIAL_EDIT_OP` (`trialEditKindOf`), and `rebuild` answers null for anything else, so `labkit:trialGuides` is unresolved and `rebuilt` throws `HistoryRestoreError` from the restore effect in `useRestoredHistory`. The scene's whole history is lost, and the error escapes an effect. The trial's own history drops these steps first (`savedUndo.ts` `withoutSessionSteps` over `SESSION_OPS`, guides and layer-list steps); the scene path should do the same, since that step's state is not saved.
- evidence: read (savedUndo.ts withoutSessionSteps, history/src/serialized.ts opToSerial, history/src/restore.ts strict throw, trialGuides.ts guidesStep)
- severity: high
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/state/savedUndo.ts (export the session-step filter)
- size: function
- cause: session-only steps not filtered from serialized scene history
- confidence: likely

## The lab's zoom controls ignore the canvas's own zoom limits and axis
- where: packages/labkit/src/scene/useSceneCamera.ts:28 (useSceneCamera camera.set / zoomRange / zoomOf)
- scenario: `<TrialSceneCanvas viewport={{ zoom: { min: 0.5, max: 2 } }}>`. The canvas's wheel, pinch and key zoom stop at 0.5–2, but the lab's zoom buttons and slider clamp to `DEFAULT_MIN_ZOOM`/`DEFAULT_MAX_ZOOM` (0.1–8) and report that range, so the lab zooms to 8× where the canvas itself refuses. With `viewport={{ zoom: { axis: 'x' } }}`, `clampZoomAbout` scales both axes, so the lab's zoom stretches the y axis the canvas holds fixed. `zoomOf` reads `scale.x` only, so with `axis: 'y'` the readout never moves. One zoom range is answered two ways: the canvas's `viewport.zoom` and the camera's constants.
- evidence: read (viewportZoom.ts ViewportZoomOptions min/max/axis; zoomBounds.ts defaults)
- severity: medium
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx (pass `rest.viewport?.zoom` to the camera)
- size: function
- cause: hard-coded zoom range, viewport.zoom not read
- confidence: likely

## The trial's tool rail keeps a scene canvas's live keys after the canvas unmounts
- where: packages/labkit/src/scene/useSceneToolSlot.ts:43 (useSceneToolSlot reported)
- scenario: an instrument that renders `TrialSceneCanvas` only in some mode, or swaps it for a plain `canvas` body. While it is mounted, `reported` calls `slot.setToolShortcuts(...)`, and `useTrialToolSlot` keeps those keys in state. Nothing clears them on unmount: the hook has no cleanup, and `setToolShortcuts` takes only a record, so `undefined` can't be passed back. Once the canvas is gone, the rail goes on showing the scene's keys instead of each `TrialTool.shortcut`, and keeps showing keys for tools nothing answers.
- evidence: read (useTrialToolSlot.ts keys state; instrument/types.ts setToolShortcuts doc)
- severity: low
- fix: packages/labkit/src/scene/useSceneToolSlot.ts, packages/labkit/src/instrument/types.ts, packages/labkit/src/trial/useTrialToolSlot.ts
- size: function
- cause: no teardown of reported shortcuts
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
