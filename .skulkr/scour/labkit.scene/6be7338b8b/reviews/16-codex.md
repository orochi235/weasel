## Scene zoom leaves the trial title bar showing the previous percentage
- where: packages/labkit/src/scene/useSceneCamera.ts:44 (useSceneCamera)
- scenario: Zoom an ordinary scene trial from 100% to 200% with the lab zoom field. The canvas view moves without changing the trial record, and the camera publishes a view notification. The title bar only subscribes to the camera's range and memoizes its context from the record, drawn view, camera and range endpoints. Those dependencies stay the same, so the title bar can keep displaying 100% while the canvas and lab field show 200%.
- evidence: read
- severity: medium
- fix: packages/labkit/src/trial/useTrialChromeContext.ts
- size: function
- cause: live zoom read without a view subscription in trial chrome
- confidence: sure

## Reset reopens the latest default path instead of the path used at mount
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:72 (TrialSceneCanvasInner)
- scenario: An instrument mounts with defaultPathEdit targeting path A and later rerenders with a default targeting path B, with both nodes present in the fresh scene. SceneCanvas uses the default only on mount. Reset reads the latest prop through useLatest and opens B even though the canvas opened on A. Removing the prop after mount similarly stops Reset from reopening A.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx
- size: line
- cause: mount default tracked as a live prop
- confidence: sure

## A save during an open scene journal pairs undo with an older document
- where: packages/labkit/src/scene/useTrialScene.ts:57 (useTrialScene)
- scenario: In a persisted scene trial, insert a rectangle through an open scene journal and leave the session open through a storage write. The journal step changes the trial history source's undo stamp and triggers a save. The hook observes only the parent history, so the trial's serialized scene still lacks the rectangle. Scene history serialization already includes the journal's pending insert as an applied undo entry. Reload can therefore show the pre-insert document with an Undo step for a rectangle that was never loaded.
- evidence: read
- severity: high
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/scene/useTrialScene.ts
- size: design
- cause: document and history serialize different journal states
- confidence: sure

## Reset skips the factory selection when the instrument opens with serialized scene state
- where: packages/labkit/src/scene/sceneArrivals.ts:137 (load)
- scenario: An instrument returns a serialized scene from initialState and its useTrialScene factory selects box A. Select box B and Reset while both boxes still exist in the initial document. The stored-scene branch reloads the initial document while retaining B, because only the null-state branch calls the factory and applies its selection. The hook promises to use the factory selection on every Reset when the factory selects something.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/sceneArrivals.ts
- size: function
- cause: reset selection restoration limited to null document state
- confidence: sure

## Registered snap sources can collide with the trial's generated guides source
- where: packages/labkit/src/scene/useSceneRulers.tsx:26 (guidesName)
- scenario: An instrument installs a guideSnapSource with id lk-guides through the canvas snap-source registry, which works until trial guide snapping is enabled. The trial also chooses lk-guides because it checks only the layer and prop and preset source IDs. Starting a snapping gesture then validates the concatenated prop and registry sources and throws on the duplicate ID.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/useSceneRulers.tsx
- size: function
- cause: registered sources excluded from ID allocation
- confidence: sure

## A running drag keeps snapping to guides after the guides are switched off
- where: packages/labkit/src/scene/useSceneRulers.tsx:86 (useSceneRulers)
- scenario: Start moving a shape with guide snapping on, then turn off Snap or Guides while holding the drag, for example with a second pointer on the Guides menu. The guide snap source remains in the running session, which captured its sources at press time. Its collector still reads all guides, so the shape continues to snap even to a guide the canvas no longer draws. Turning snapping on during a drag has the reverse problem because the running session lacks the source.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/useSceneRulers.tsx
- size: function
- cause: session-captured source membership used as a live switch
- confidence: sure

## Dropped redo can reappear when a suspended scene journal resumes
- where: packages/labkit/src/scene/sceneTrialHistory.ts:96 (sceneTrialHistory)
- scenario: Undo a scene edit on the main history, open a mode journal, make and undo a journal edit, then suspend the mode. The main history exposes its redo while the mode is suspended. A new trial annotation edit drops that redo to start a new branch, but the scene source skips the suspended journal. Resuming the mode exposes the old journal redo even though the trial discarded the previous redo path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/history/src/journal.ts
- size: design
- cause: redo invalidation skips suspended journals
- confidence: sure

## Unmounting one of two scene canvases removes shortcuts from the surviving trial palette
- where: packages/labkit/src/scene/useSceneToolSlot.ts:44 (useSceneToolSlot)
- scenario: Render two scene canvases with the same trial slot, for example a main view and a conditional detail view, and give both a tool with a reported shortcut. Close the detail view. Its cleanup unconditionally clears the trial's entire shortcut report. The surviving canvas has the same tools and bindings, so SceneCanvas does not report again and the rail loses its shortcut labels even though the keys still work.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/useSceneToolSlot.ts, packages/labkit/src/trial/useTrialToolSlot.ts
- size: design
- cause: shortcut reports have no ownership
- confidence: sure

## Reset leaves an uncontrolled scene canvas panned and zoomed
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:73 (TrialSceneCanvasInner)
- scenario: In the default scene trial, pan the canvas, set the lab zoom to 200%, and click Reset. The lab resets the trial's recorded view and reloads the scene, but this canvas keeps its view internally. Its scene reset callback only handles the opening path, so the trial camera still shows the pre-reset pan and zoom instead of the opening framing.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx, packages/labkit/src/scene/useSceneCamera.ts
- size: function
- cause: scene reset omits the canvas-owned camera
- confidence: sure

## Reload discards saved undo when the scene opens in a journaled mode
- where: packages/labkit/src/scene/sceneArrivals.ts:105 (createSceneArrivals.restore)
- scenario: Mount a persisted scene trial whose instrument uses useModeMachine with an initial journaled mode. useTrialScene loads the saved document during initialization, so there is no pending arrival. The instrument's mode effect opens a journal before the enclosing trial restores its saved undo. The arrival gate runs the restore immediately, the history engine refuses to restore while the journal is open, and the trial's recovery clears the undo. Closing the mode later cannot recover it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneArrivals.ts
- size: design
- cause: standalone history restore bypasses the journal gate
- confidence: sure

## Files read

packages/labkit/src/scene/TrialSceneCanvas.less
packages/labkit/src/scene/TrialSceneCanvas.stories.tsx
packages/labkit/src/scene/TrialSceneCanvas.tsx
packages/labkit/src/scene/index.ts
packages/labkit/src/scene/sceneArrivals.ts
packages/labkit/src/scene/sceneResets.ts
packages/labkit/src/scene/sceneTrialHistory.ts
packages/labkit/src/scene/useSceneCamera.ts
packages/labkit/src/scene/useSceneRulers.tsx
packages/labkit/src/scene/useSceneToolSlot.ts
packages/labkit/src/scene/useTrialScene.ts
packages/labkit/src/scene/useTrialSceneReset.ts
<!-- done: 10 findings, files read: 12 -->
