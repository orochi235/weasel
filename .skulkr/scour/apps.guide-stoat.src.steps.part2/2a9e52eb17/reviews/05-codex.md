## The two-view seam can push the right canvas out of the layout
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:60 (ViewsEditor)
- scenario: Open the chapter in a narrow browser or drag the seam toward its 600px maximum in a 550px example → the fixed left pane consumes the available width and the right view loses its canvas area. Both views should remain usable when the available width changes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.css
- size: design
- cause: split limits independent of container width
- confidence: sure

## The first document's right session disappears at narrow widths
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.css:30 (.sessions-pane--left)
- scenario: Open the First tab in a 375px phone viewport → the 400px nonshrinking left pane plus the seam exceeds the panel width, and the flexing right pane can shrink to zero. Both sessions should have usable space.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: design
- cause: nonshrinking fixed split
- confidence: sure

## Moving a box below the floor still draws it in front of the floor
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:94 (createRoomLayer)
- scenario: Select a box and drag its vertical axis downward until it is entirely beneath the slab → the renderer still paints its faces over the opaque floor. From the home camera the floor should occlude the box.
- evidence: read
- severity: medium
- size: design
- cause: floor forced to back of painter order
- confidence: sure

## Turning Editing off leaves document mutations available in History
- where: apps/guide-stoat/src/steps/48-feature/Feature.tsx:75 (FeatureApp)
- scenario: Insert a box, turn Editing off, and choose Start of history → HistoryPanel still calls jumpToHistoryIndex on the writable scene and removes the box. Player mode should prevent history navigation from changing the document.
- evidence: read
- severity: medium
- size: function
- cause: editing switch gates only canvas presets
- confidence: sure

## Recording an undo of a preexisting edit cannot replay that undo
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:38 (restoreBaseline)
- scenario: Move a box before pressing Record, then undo the move by keyboard during recording. Replay restores the already-moved box and clears the history, so replaying the undo cannot move it back as the original input did.
- evidence: read
- severity: medium
- size: design
- cause: baseline discards existing undo history
- confidence: sure

## Replay starts with the tool left active after recording
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)
- scenario: Start recording with the box tool already active, drag to create a box, then switch to Hand before replaying. The baseline restores the scene and view but leaves the Hand tool active, so the original insertion drag can pan instead.
- evidence: read
- severity: medium
- size: design
- cause: active tool omitted from replay baseline
- confidence: sure

## Aborting replay during baseline loading leaves a frame subscription pending
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:20 (nextPaint)
- scenario: Start a replay and stop it or leave the chapter before the baseline paints → replayRecording stops awaiting the baseline, but its callback remains registered until a frame occurs. If the canvas remains offscreen, repeated attempts can accumulate callbacks until it paints again. Aborting should release each pending subscription immediately.
- evidence: read
- severity: low
- size: function
- cause: paint wait ignores abort signal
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

<!-- done: 7 findings, files read: 49 -->
