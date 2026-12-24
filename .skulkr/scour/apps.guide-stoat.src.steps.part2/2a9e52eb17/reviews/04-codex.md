## A narrow Sessions embed can lose its right canvas
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.css:35 (.sessions-pane--left)
- scenario: Open the first tab in a 375 CSS-pixel-wide embed → the fixed 400-pixel left pane cannot shrink, and the right pane gets zero available width. Both views should have usable space on the initial visit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: split width and limits ignore the container
- confidence: sure

## The Views split can give the right canvas zero width
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:23 (ViewsEditor)
- scenario: Open the example in a 375 CSS-pixel-wide embed, or drag the seam to 600 in a 600-pixel embed → the fixed-width left pane and handle consume the available width, leaving no space for the right camera the minimap controls. The split should keep both canvases usable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.css
- size: function
- cause: split limits ignore the container
- confidence: sure

## The Boxes list reports multiple selections as a single-select listbox
- where: apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx:29 (BoxList)
- scenario: Marquee-select two boxes represented in the list → ItemList emits aria-selected=true on both options but omits aria-multiselectable because the list declares single selection. Its accessibility semantics should match the selection it displays.
- evidence: read
- severity: low
- size: line
- cause: list selection mode differs from canvas selection mode
- confidence: sure

## Turning Editing off still allows document edits through History
- where: apps/guide-stoat/src/steps/48-feature/Feature.tsx:75 (FeatureApp)
- scenario: Move a box, turn Editing off, then pick Start of history → HistoryPanel calls jumpToHistoryIndex on the mutable scene and moves the box back while the demo is in player mode. The mode described as disabling edits should prevent history jumps too.
- evidence: read
- severity: medium
- size: function
- cause: editing switch gates only canvas features
- confidence: sure

## The walker opens outside a narrow canvas
- where: apps/guide-stoat/src/steps/43-rig/Walk.tsx:43 (WalkApp)
- scenario: Open the rig example in a 320 CSS-pixel-wide embed → the canvas uses the default view with its origin at zero and the walker stands around x=330, so the walker begins outside the visible area. The initial camera should frame the subject of the example.
- evidence: read
- severity: medium
- size: function
- cause: fixed world placement with no camera fit
- confidence: sure

## Boxes remain visible through the opaque floor after a downward axis drag
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:93 (createRoomLayer)
- scenario: Select Red and drag its Y handle down until the box is below y=0 → the floor is always painted before the box, so the box appears in front of the slab even where the slab should occlude it from the opening camera.
- evidence: read
- severity: medium
- size: design
- cause: floor is forced behind every box regardless of depth
- confidence: sure

## Replay cannot undo an edit made before recording
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:14 (baselineOf)
- scenario: Move a box, start recording, use the canvas's Undo shortcut, and stop. Replay restores the moved pose but clears the undo stack, so the recorded shortcut leaves the box at the moved pose instead of undoing the move again.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/recording.ts
- size: design
- cause: replay baseline omits history and its cursor
- confidence: sure

## A replay starts with the current selection instead of the recorded selection
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:38 (restoreBaseline)
- scenario: Select a box before recording, record Delete, stop, then replay → the baseline reloads the deleted box, but the selection remains empty and Delete has no selected box to remove. Replay should restore the selection that made the original key effective.
- evidence: read
- severity: medium
- size: function
- cause: baseline excludes session selection
- confidence: sure

## Replay interprets drags with the tool active at playback time
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:14 (baselineOf)
- scenario: Activate the box tool before Record, record a box drag, stop, then switch to the hand tool before Replay → the drag pans instead of inserting the box. The active tool at the start of recording should determine how the first drag routes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx
- size: design
- cause: baseline excludes active tool
- confidence: sure

## Stopping replay leaves its first-frame subscription pending
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:20 (nextPaint)
- scenario: Abort while the replay is waiting for its baseline frame, such as when leaving the example before the canvas paints → replayRecording's abort race resolves but the frame callback only unsubscribes on paint. The abort should release the subscription and settle the baseline wait even when the canvas stops painting.
- evidence: read
- severity: low
- size: function
- cause: abort signal never reaches the paint wait
- confidence: sure

## Replacing ReplayApp's scene leaves the recorder on the old document
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:64 (ReplayApp)
- scenario: A caller rerenders the exported ReplayApp with a different scene prop, then records and replays a drag → the canvas edits the new scene while the recorder captures and restores the first scene. The recorder should follow the same document as the canvas and release any recording or replay attached to the replaced document.
- evidence: read
- severity: low
- size: function
- cause: initializer permanently captures scene prop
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
