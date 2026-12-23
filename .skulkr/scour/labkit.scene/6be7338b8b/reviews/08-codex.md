## Undo fails to restore a guide edited inside a trial batch
- where: packages/labkit/src/scene/sceneTrialHistory.ts:62 (sceneTrialHistory)
- scenario: Move a guide from 80 to 140 inside a trial history batch. useTrialGuides.commit applies the move before calling snapshot. The scene source then applies it again through applyBatch, so the move op overwrites its remembered prior guide with the guide at 140. Undo leaves the guide at 140 instead of returning it to 80.
- evidence: read
- severity: medium
- fix: packages/labkit/src/rulers/trialGuides.ts, packages/labkit/src/trial/trialHistory.ts
- size: design
- cause: recording conflated with applying
- confidence: sure

## Enabling trial guide snapping can prevent the canvas from starting a snap gesture
- where: packages/labkit/src/scene/useSceneRulers.tsx:56 (useSceneRulers)
- scenario: Pass a canvas's own guideSnapSource with its default id through snap.sources and offer trial rulers. Once trial guides and guide snapping are shown, the wrapper appends another source named guides. SceneCanvas rejects the duplicate at gesture start. The trial source needs its own identity so it can coexist with the supplied source.
- evidence: read
- severity: medium
- size: line
- cause: shared default snap source id
- confidence: sure

## The lab zooms a scene canvas whose viewport zoom is disabled
- where: packages/labkit/src/scene/useSceneCamera.ts:32 (useSceneCamera)
- scenario: Mount a TrialSceneCanvas with viewport={{ zoom: false }} for a fixed-scale diagram. Its own viewport zoom is disabled, but the lab still publishes an actionable zoom with the default range. The header plus button and lab zoom shortcut can change the scale.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx
- size: function
- cause: disabled zoom treated as default zoom
- confidence: sure

## Lab zoom can change the axis the canvas asked to hold fixed
- where: packages/labkit/src/scene/useSceneCamera.ts:73 (zoomedTo)
- scenario: Open an x-only zoom canvas with x scale 1 and y scale 2. Click the lab's percentage to reset to actual size. LabZoom requests scales (1, 1) and zoomedTo treats the unchanged x scale as a pan, passing through the change to y. An x-only lab zoom at its target scale should leave the view alone.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/LabZoom.tsx, packages/labkit/src/canvas/cameraZoom.ts
- size: design
- cause: inferred zoom intent from one scale component
- confidence: sure

## A superseded tool request can permanently suppress canvas picks
- where: packages/labkit/src/scene/useSceneToolSlot.ts:61 (useSceneToolSlot)
- scenario: Supply a ToolsApi through SceneCanvas.tools and have onToolsCreated enforce a currently available tool. The canvas last reported Select. The trial requests Pen, but a policy update sets Select again before a Pen report is committed. A Select report is ignored, and a later canvas hotkey selecting Ellipse is ignored too. Until Pen is reported or the trial requests another registered tool, the rail misses canvas picks.
- evidence: read
- severity: medium
- size: design
- cause: request completion requires an active-tool report that may never arrive
- confidence: likely

## TrialSceneCanvas drops cleanup returned by a callback ref
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:84 (TrialSceneCanvasInner)
- scenario: A React 19 callback ref subscribes to the canvas view when it receives the API and returns the unsubscribe function. The forwarding callback discards that result. On detach React calls the wrapper with null and the subscription cleanup is lost.
- evidence: read
- severity: low
- size: function
- cause: callback ref return value discarded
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

<!-- done: 6 findings, files read: 11 -->
