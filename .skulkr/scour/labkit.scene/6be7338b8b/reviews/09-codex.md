## Removing a requested tool can permanently stop canvas picks from reaching the trial rail
- where: packages/labkit/src/scene/useSceneToolSlot.ts:112 (caughtUp)
- scenario: Pick a tool in the trial rail and remove that tool from the canvas's dynamic registry before the canvas reports it active. With just one request outstanding, a report for the fallback tool cannot clear the request. Later canvas hotkeys for tools still in the registry change the canvas but never move the rail, which should resume following canvas picks as soon as the requested tool becomes unavailable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending activation survives removal of its target
- confidence: sure

## A deferred scene load erases the matching history received from another tab
- where: packages/labkit/src/scene/useTrialScene.ts:136 (load)
- scenario: Open the same trial in two tabs, start a journaled edit in one, and let the other tab save a new scene with undo entries. The local hook queues the scene state until the journal closes, while useHeldOwnHistory independently processes the saved undo. When the queued scene loads it clears the scene's history, with no second restore for the already-consumed save. Undo should retain the entries that came with the incoming scene.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useRestoredHistory.ts
- size: design
- cause: document load and undo restore are scheduled independently
- confidence: sure

## A horizontal-only zoom setting can still zoom vertically from the trial toolbar
- where: packages/labkit/src/scene/useSceneCamera.ts:73 (zoomedTo)
- scenario: At scale x=2 and y=1 on a canvas with viewport.zoom.axis set to x, choose 200% in the lab zoom field. The lab supplies a view with both axes at 2. Because x is already 2 the adapter calls this a pan and forwards the whole view, so y changes to 2. Setting the zoom to its current value should leave both axes where they are.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pan detection compares only the selected axis
- confidence: sure

## Turning on trial rulers can overwrite a caller's canvas layer
- where: packages/labkit/src/scene/useSceneRulers.tsx:55 (useSceneRulers)
- scenario: An instrument supplies a custom canvas layer keyed lk-guides, then enables the trial's rulers to offer the standard guide controls. The wrapper replaces the caller's layer with the built-in guide layer, even while guides are hidden. Both layers should survive or the collision should be rejected explicitly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unchecked insertion under a fixed layer key
- confidence: sure

## The scene canvas story offers undo without any way to make an edit
- where: packages/labkit/src/scene/TrialSceneCanvas.stories.tsx:27 (Body)
- scenario: Open the story described as a scene under the lab's undo and try to select or drag the rectangle before pressing Undo. The bare canvas has no editing features enabled, so neither interaction makes an entry and the story cannot demonstrate its advertised integration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story omits an editing preset
- confidence: sure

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
