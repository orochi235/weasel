## A tool request can block canvas-to-palette sync after the requested tool disappears
- where: packages/labkit/src/scene/useSceneToolSlot.ts:61 (useSceneToolSlot)
- scenario: A palette pick requests a registered drawing tool. The instrument changes its tool registry before the next canvas report, removing that tool. The outstanding request can no longer be answered. With no superseding request in `passed`, subsequent canvas hotkeys for remaining tools are ignored by the palette.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneToolSlot.ts
- size: function
- cause: pending requests survive invalidation by registry changes
- confidence: likely

## A suspended journal makes an incoming scene load throw
- where: packages/labkit/src/scene/useTrialScene.ts:101 (createSceneArrivals)
- scenario: Suspend a scene history journal, then receive replacement trial state while it is suspended. The active-journal lookup returns null, so the hook consumes the pending arrival and calls loadState. The scene still counts the suspended journal as open and rejects the load. The replacement should wait until the journal closes.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/labkit/src/scene/useTrialScene.ts
- size: design
- cause: arrival gating checks active journals while loading rejects all open journals
- confidence: sure

## Entering the current zoom changes the locked axis of a scene camera
- where: packages/labkit/src/scene/useSceneCamera.ts:73 (zoomedTo)
- scenario: With `viewport.zoom.axis: 'x'`, start at scales (1, 1), then zoom X to 2. Enter the displayed 200% in the lab zoom control. `zoomCameraTo` proposes scales (2, 2), and the equality check on X mistakes that proposal for a pan and forwards it, changing Y from 1 to 2. Y should stay at 1.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneCamera.ts
- size: function
- cause: pan detection checks only the selected scale
- confidence: sure

## A trial history batch re-applies operations that were already applied
- where: packages/labkit/src/scene/sceneTrialHistory.ts:63 (sceneTrialHistory)
- scenario: Commit an already-applied custom snapshot operation inside a trial history batch. For example, a custom operation appends a single item to auxiliary state, then its caller passes it to the trial snapshot recorder. The scene source uses applyBatch and invokes the append again, while the same recording outside the batch only adds a history entry. One undo removes one item and leaves the duplicate behind.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/core/src/core/scene/recorder.ts
- size: design
- cause: batch recording uses the path for applying new mutations
- confidence: sure

## Trial rulers replace a caller's layer named lk-guides
- where: packages/labkit/src/scene/useSceneRulers.tsx:55 (useSceneRulers)
- scenario: Pass a page-painted scene a custom layer named `lk-guides`, for example to draw document guides, and enable trial rulers for temporary measurement guides. Mounting the rulers replaces the custom layer entry even when trial guides are hidden. The two layers should coexist or the conflicting name should be rejected explicitly.
- evidence: read
- severity: low
- fix: packages/labkit/src/scene/useSceneRulers.tsx
- size: function
- cause: the injected layer uses a fixed key in the caller's layer map
- confidence: sure

## Lab zoom loses its center on one axis of an anisotropic scene view
- where: packages/labkit/src/scene/useSceneCamera.ts:75 (zoomedTo)
- scenario: Start with scales (1, 2) and both axes zoomable. Enter 200% in the lab. The lab's proposal changes X and leaves Y at 2, so the hook reconstructs the Y anchor as zero. It then applies the X factor to Y too, making its scale 4 about the top edge, so the world point at the view center moves vertically. The zoom should preserve the center on each axis it actually scales.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneCamera.ts, packages/labkit/src/canvas/cameraZoom.ts
- size: design
- cause: reconstructing a focal point from a proposal that leaves one axis unchanged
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
