## The second view runs out of canvas when the split exceeds the available width
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:22 (SPLIT)
- scenario: Open the demo in a 375 px viewport or drag the left pane to 600 px in a narrower embed → the left pane alone exceeds the available width and the right view loses its usable canvas. The split needs to account for both panes and the handle.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.css
- size: function
- cause: fixed pixel split independent of container width
- confidence: sure

## The right session loses its canvas in a narrow embed
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.css:32 (.sessions-pane--left)
- scenario: Open the First tab in a 375 px viewport → the 400 px unshrinkable left pane and the handle consume the available width before the right pane gets any. Both editing sessions should remain usable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: fixed pixel split independent of container width
- confidence: sure

## The room paints boxes through its floor
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:94 (createRoomLayer)
- scenario: Select a box and drag its vertical axis down until it is just beneath the floor → the box still paints over the floor where their projections overlap. The intervening slab should hide it.
- evidence: read
- severity: medium
- size: design
- cause: floor always drawn behind every box
- confidence: sure

## The player switch leaves history editing enabled
- where: apps/guide-stoat/src/steps/48-feature/Feature.tsx:74 (FeatureApp)
- scenario: Draw a box, turn Editing off, then pick Start of history → HistoryPanel calls jumpToHistoryIndex on the writable scene and removes the box even in player mode. The history list should not edit in that mode.
- evidence: read
- severity: medium
- size: function
- cause: history jumps bypass the feature switch
- confidence: sure

## The registry reports inactive tool bindings as live
- where: apps/guide-stoat/src/steps/49-registry/reflect.ts:114 (useRegistryRows)
- scenario: Leave Select active and inspect Bindings → the inspector lists the Hand tool's drag binding alongside Select's as live, although the Hand binding only routes when Hand is active. The listing should distinguish inactive-tool bindings.
- evidence: read
- severity: low
- size: function
- cause: bindings collected from every mounted tool without eligibility
- confidence: sure

## Replay loses the history that recorded Undo needs
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:36 (restoreBaseline)
- scenario: Edit a box, start recording, undo that edit with the canvas keyboard shortcut, stop and replay → replay restores the edited scene but loadState clears the pre-recording history, so the recorded Undo has nothing to undo. Replay should restore the starting history needed by the recorded input.
- evidence: read
- severity: medium
- size: design
- cause: baseline holds document content without history
- confidence: sure

## Replay uses the selection left over from the end of recording
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)
- scenario: Select a box, start recording, delete it with the keyboard, stop and replay → the box returns with no selection and the recorded Delete has no target. Replay should restore the selection from the start of recording before dispatching Delete.
- evidence: read
- severity: medium
- size: design
- cause: baseline omits selection and loadState only filters the current selection
- confidence: sure

## Replay interprets a recorded drag with the currently active tool
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)
- scenario: Choose the box tool before recording, record a drag to create a box, stop, select the hand tool, then replay → the drag pans instead of inserting a box. The starting tool should be restored with the baseline.
- evidence: read
- severity: medium
- size: design
- cause: baseline omits active tool
- confidence: sure

## Aborting replay leaves its wait-for-paint subscription attached
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:20 (nextPaint)
- scenario: Abort a replay during baseline restoration before the requested frame paints → replayRecording resolves on abort, but nextPaint stays subscribed until an unrelated later paint. If the canvas stops painting, the listener and pending promise never settle through this path. Abort should release the subscription immediately.
- evidence: read
- severity: low
- size: function
- cause: paint wait does not observe the replay abort signal
- confidence: sure

## A new recording initially displays the previous recording's event count
- where: apps/guide-stoat/src/steps/50-replay/recording.ts:67 (createRecorder)
- scenario: Record several events, stop, and press Record again without touching the canvas → the Events readout still shows the old count even though the new recording is empty. It should show zero immediately.
- evidence: read
- severity: low
- size: line
- cause: recording start resets replayed but leaves events untouched
- confidence: sure

## The viewer omits the zoom modifier used on Windows and Linux
- where: apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:44 (ViewerApp)
- scenario: Open Viewer on Windows or Linux and follow its zoom instruction → it only says Cmd+scroll, though the wheel handler accepts Ctrl+scroll and those keyboards have no Cmd key. The note should say which modifier those users can press.
- evidence: read
- severity: low
- size: line
- cause: platform-specific help text
- confidence: sure

## Files read

apps/guide-stoat/src/steps/37-views/Views.tsx
apps/guide-stoat/src/steps/37-views/minimap.ts
apps/guide-stoat/src/steps/38-sessions/Pane.tsx
apps/guide-stoat/src/steps/38-sessions/Sessions.css
apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
apps/guide-stoat/src/steps/38-sessions/documents.ts
apps/guide-stoat/src/steps/38-sessions/saved.ts
apps/guide-stoat/src/steps/39-renderer/Shading.css
apps/guide-stoat/src/steps/39-renderer/Shading.tsx
apps/guide-stoat/src/steps/39-renderer/background.ts
apps/guide-stoat/src/steps/39-renderer/shadow.ts
apps/guide-stoat/src/steps/41-motion/Motion.css
apps/guide-stoat/src/steps/41-motion/Motion.tsx
apps/guide-stoat/src/steps/41-motion/readout.ts
apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx
apps/guide-stoat/src/steps/42-scene-motion/PoseReadout.tsx
apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.css
apps/guide-stoat/src/steps/42-scene-motion/SceneMotion.tsx
apps/guide-stoat/src/steps/42-scene-motion/camera.ts
apps/guide-stoat/src/steps/42-scene-motion/entrance.ts
apps/guide-stoat/src/steps/43-rig/PoseReadout.tsx
apps/guide-stoat/src/steps/43-rig/Walk.css
apps/guide-stoat/src/steps/43-rig/Walk.tsx
apps/guide-stoat/src/steps/43-rig/useWalkCycle.ts
apps/guide-stoat/src/steps/43-rig/walker.ts
apps/guide-stoat/src/steps/45-3d/Readout.tsx
apps/guide-stoat/src/steps/45-3d/Room.css
apps/guide-stoat/src/steps/45-3d/Room.tsx
apps/guide-stoat/src/steps/45-3d/renderer.ts
apps/guide-stoat/src/steps/45-3d/roomScene.ts
apps/guide-stoat/src/steps/48-feature/Feature.css
apps/guide-stoat/src/steps/48-feature/Feature.tsx
apps/guide-stoat/src/steps/48-feature/authoring.ts
apps/guide-stoat/src/steps/48-feature/centers.ts
apps/guide-stoat/src/steps/48-feature/document.ts
apps/guide-stoat/src/steps/48-feature/runtime.ts
apps/guide-stoat/src/steps/49-registry/Registry.css
apps/guide-stoat/src/steps/49-registry/Registry.tsx
apps/guide-stoat/src/steps/49-registry/RegistryPanel.tsx
apps/guide-stoat/src/steps/49-registry/lock.ts
apps/guide-stoat/src/steps/49-registry/reflect.ts
apps/guide-stoat/src/steps/50-replay/Replay.css
apps/guide-stoat/src/steps/50-replay/Replay.tsx
apps/guide-stoat/src/steps/50-replay/baseline.ts
apps/guide-stoat/src/steps/50-replay/recording.ts
apps/guide-stoat/src/steps/51-viewer/Viewer.css
apps/guide-stoat/src/steps/51-viewer/Viewer.tsx
apps/guide-stoat/src/steps/51-viewer/document.ts
apps/guide-stoat/src/steps/index.ts
<!-- done: 11 findings, files read: 49 -->
