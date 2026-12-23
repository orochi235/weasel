## Undo availability and undo ordering read different stacks during a journal
- where: packages/labkit/src/scene/sceneTrialHistory.ts:54 (sceneTrialHistory)
- scenario: Make a scene edit, add a later trial annotation, then open a scene journal and make a newer journal edit → the scene reports that it can undo the journal edit, but its undo stamp belongs to the older outer scene entry. The trial can undo the annotation ahead of the newer scene edit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/undo/historyStamps.ts
- size: design
- cause: availability follows the active journal while stamps follow the outer history
- confidence: sure

## Callback refs lose their cleanup on canvas detach
- where: packages/labkit/src/scene/TrialSceneCanvas.tsx:84 (TrialSceneCanvasInner)
- scenario: Pass a React 19 callback ref that subscribes to the canvas API and returns the unsubscribe function → the wrapper discards the cleanup and React calls the wrapper with null on detach. The consumer's subscription remains attached.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/TrialSceneCanvas.tsx
- size: function
- cause: discarded callback-ref return value
- confidence: sure

## Enabling guide snapping can introduce duplicate snap source IDs
- where: packages/labkit/src/scene/useSceneRulers.tsx:57 (useSceneRulers)
- scenario: Give a trial canvas a host guide source built with the exported guideSnapSource defaults, then enable the trial's guide snapping → the hook adds another source named guides and SceneCanvas throws when a snapping gesture begins. The two sets of guides need distinct source IDs.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneRulers.tsx
- size: line
- cause: trial guide source uses the shared default ID
- confidence: sure

## Absolute zoom changes the locked axis when the unlocked axis already matches
- where: packages/labkit/src/scene/useSceneCamera.ts:73 (zoomedTo)
- scenario: Start at scale {x: 1, y: 2} with axis set to x and enter 100% in the lab's zoom field → zoomCameraTo builds scale {x: 1, y: 1}, and the wrapper treats that as pure pan because X is unchanged. Y changes scale and translation even though it is locked.
- evidence: read
- severity: medium
- fix: packages/labkit/src/canvas/cameraZoom.ts
- size: function
- cause: pan detection compares only one scale component
- confidence: sure

## Absolute zoom preserves an existing axis ratio despite requesting the same scale on both axes
- where: packages/labkit/src/scene/useSceneCamera.ts:81 (zoomedTo)
- scenario: Start with the default both-axis zoom and an anisotropic view at scale {x: 1, y: 2}, then enter 200% in the lab's zoom field → atScale requests {x: 2, y: 2}, but the adapter applies the X factor of two to both axes, producing {x: 2, y: 4}. Y should stay at its requested scale.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneCamera.ts
- size: function
- cause: per-axis target collapsed to a single ratio
- confidence: sure

## A delayed remote scene load clears the remote history just restored
- where: packages/labkit/src/scene/useTrialScene.ts:102 (createSceneArrivals)
- scenario: While a journal is open, receive a trial state and its saved undo from another tab → the scene state waits for the journal to close, while useHeldOwnHistory restores the remote undo into the outer stack independently. When the queued arrival calls loadState, that call clears the restored history. The arriving scene should keep the undo paired with it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/trial/useRestoredHistory.ts
- size: design
- cause: state and history arrive through independent effects
- confidence: sure

## A suspended scene journal makes an incoming scene load throw
- where: packages/labkit/src/scene/useTrialScene.ts:102 (createSceneArrivals)
- scenario: Open a journal with scene.history.beginJournal, suspend it, then receive a saved scene from another tab → activeJournal returns null, so the hook discards its pending arrival and calls loadState. The scene still tracks the suspended journal as open and rejects the load. The update should wait for the journal to finish.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/sceneJournals.ts, packages/core/src/core/scene/historyFacade.ts
- size: design
- cause: active-journal test misses suspended open journals
- confidence: sure

## A removed tool can leave canvas hotkeys unable to update the palette
- where: packages/labkit/src/scene/useSceneToolSlot.ts:61 (useSceneToolSlot)
- scenario: A canvas using the supported ToolsApi takeover queues a palette request for Pen, then swaps its registry to one without Pen before acknowledging it. The user activates Select or Hand on that replacement canvas → caughtUp discards every report because Pen never arrives and there is no superseded request. The palette should resume following tools on the current canvas once its request becomes impossible.
- evidence: read
- severity: medium
- fix: packages/labkit/src/scene/useSceneToolSlot.ts
- size: function
- cause: pending request has no invalidation on registry changes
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

<!-- done: 8 findings, files read: 11 -->
