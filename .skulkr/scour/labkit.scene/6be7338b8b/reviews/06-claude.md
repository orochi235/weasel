# labkit.scene findings

## A scene trial's saved history keeps layer-list steps, so restoring it throws
- where: packages/labkit/src/scene/sceneTrialHistory.ts:79 (sceneTrialHistory → serialize / restore)
- scenario: an instrument that renders `TrialSceneCanvas` and also declares `layers` (a top-level `LayerCapability`, independent of `canvas`) gets the trial's layer list (`useTrialLayerStack`). A reorder or visibility toggle snapshots a `TRIAL_LAYERS_OP` step (`layerStateOp`). With the scene history mounted, that step goes through `record` onto the scene's stack. `serialize` returns `scene.serializeHistory()` unfiltered, and the step's op has a `name`, so `opToSerial` keeps it. On reload, or when another tab writes the trial, `restore` calls `scene.restoreHistory(saved.history)` in strict mode. Nothing rebuilds `labkit:trialLayers`: it is not registered on the scene (`trialEditKindOf` registers only `TRIAL_EDIT_OP`), and no op registry or history adapter knows it. `restoreHistory` throws `HistoryRestoreError`, and neither `useRestoredHistory` nor `holdOwnUndo` catches it. The trial's own history drops these steps before saving (`withoutSessionSteps` in `state/savedUndo.ts`, built for "a saved history leaves them out"). The scene path should drop them too, or restore best-effort.
- evidence: read (savedUndo.ts:58-78, serialized.ts:183-186, historyForm.ts:34-37, trialEditOp.ts:14-19, useRestoredHistory.ts:72,81)
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/state/savedUndo.ts
- size: function
- cause: session-step filter applied on only one of the two history paths
- confidence: likely

## The scene's tool keys stay on the trial's rail after the canvas unmounts
- where: packages/labkit/src/scene/useSceneToolSlot.ts:43 (useSceneToolSlot → reported)
- scenario: an instrument renders `TrialSceneCanvas` conditionally, for example only in one mode. While it is mounted, each tools report calls `slot.setToolShortcuts(...)`, which `useTrialToolSlot` keeps in state. When the canvas unmounts, nothing withdraws the keys, so the rail goes on showing the departed canvas's shortcuts in place of each `TrialTool.shortcut`. It should report empty keys, or the trial should drop them, on unmount.
- evidence: read (useTrialToolSlot.ts:21-30)
- severity: low
- fix: packages/labkit/src/scene/useSceneToolSlot.ts, packages/labkit/src/trial/useTrialToolSlot.ts
- size: function
- cause: report with no teardown
- confidence: likely

## After the canvas has held no tool, its first hotkey pick is reverted or never reaches the palette
- where: packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot → reported)
- scenario: the canvas's active tool is `null`. This happens when its registry has no `select` and no `defaultActiveTool`, or after `setActive(null)`. The user then presses a tool hotkey, so the canvas reports `pen`. `before === null` sends this report down the "settling" branch, which calls `push(next, slot.activeToolId)`. If the slot names a registered tool, the canvas is switched straight back to it and the hotkey is undone. If the slot names an unregistered tool (an annotation tool on the lab's slot), nothing is pushed and `setActiveTool` is never called, so the palette stays put while the canvas runs `pen`. Either way the doc's "a canvas hotkey that changes tool moves the palette with it" fails. Only `undefined` (no report yet) means the canvas is still mounting. A move from `null` to a tool that nothing asked for is a pick.
- evidence: read
- severity: low
- size: line
- cause: null-active treated as mounting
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
