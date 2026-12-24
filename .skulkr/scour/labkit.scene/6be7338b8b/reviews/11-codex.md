## Removing a requested tool can freeze canvas-to-palette synchronization
- where: packages/labkit/src/scene/useSceneToolSlot.ts:111 (caughtUp)
- scenario: The palette requests Pen while Pen is registered. The same update removes Pen from the canvas tools, so the next report cannot acknowledge Pen. With no superseded request, a subsequent hotkey activating Hand is ignored, leaving the palette on Pen. Removing the requested tool should release the pending acknowledgement so later canvas picks propagate.
- evidence: read
- severity: medium
- size: function
- cause: acknowledgement ignores registry removal
- confidence: sure

## Reset throws when a scene journal is suspended
- where: packages/labkit/src/scene/useTrialScene.ts:101 (createSceneArrivals)
- scenario: An instrument opens a scene journal and suspends it, as exercised by the core scene journal tests. Reset or an incoming saved scene sees no active journal and calls loadState, which rejects any open journal, including suspended ones. Suspending a journal that a Reset is already waiting on also triggers the failing retry.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyFacade.ts, packages/core/src/core/scene/sceneJournals.ts
- size: design
- cause: active journal used as a proxy for all open journals
- confidence: sure

## Trial history timestamps describe a different step during a scene journal
- where: packages/labkit/src/scene/sceneTrialHistory.ts:54 (sceneTrialHistory)
- scenario: Draw a trial mark after the last committed scene edit, then make an edit inside an open scene journal. Undo can step the journal, but undoStamp still describes the older committed scene edit or returns undefined if the outer stack is empty. The trial consequently cannot use the journal edit's time when choosing between the mark and the journal edit.
- evidence: read
- severity: medium
- size: function
- cause: replay uses the active journal while ordering reads the outer stack
- confidence: sure

## Actual Size can change the axis excluded by the scene zoom option
- where: packages/labkit/src/scene/useSceneCamera.ts:74 (zoomedTo)
- scenario: A scene configured for x-only zoom has scale x=1 and y=2, for example after restoring an anisotropic view. The lab's Actual Size builds a view at x=1 and y=1. The hook treats the unchanged x scale as a pan and applies the view wholesale, changing y and its anchor despite the x-only option.
- evidence: read
- severity: medium
- size: function
- cause: pan detection compares only the configured axis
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

<!-- done: 4 findings, files read: 11 -->
