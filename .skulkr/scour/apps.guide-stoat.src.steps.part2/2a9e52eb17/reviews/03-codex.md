## The left view can consume the entire two-view example
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:59 (ViewsEditor)
- scenario: Drag the seam to 600 px, then narrow the example below that width → the left pane keeps its fixed width and the right flex pane has no space, so the right canvas and the minimap's target become unusable. The seam range should leave space for both views.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.css
- size: function
- cause: split bounds ignore available width
- confidence: sure

## The sessions tab can lose its right pane when the example narrows
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.css:34 (.sessions-pane--left)
- scenario: Open the First tab in a narrow window, or drag the seam to 600 px before narrowing → the nonshrinking left pane and handle use all the available width and the right pane collapses. Both sessions should remain accessible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: fixed split with no responsive fallback
- confidence: sure

## Stopping an overshooting spring can put the zoom outside the slider's range
- where: apps/guide-stoat/src/steps/41-motion/readout.ts:44 (useReadout)
- scenario: Pick Wobbly, push the slider to 400%, and press Stop during the first overshoot → cancellation commits the displayed value above 400%, which the slider cannot express even though its accessible value text and the committed readout use it. The stopped committed zoom should obey the slider's limits.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/41-motion/Motion.tsx
- size: function
- cause: cancellation commits the unbounded spring sample
- confidence: likely

## A box moved underneath the floor still paints over the floor
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:93 (createRoomLayer)
- scenario: Select a box and drag its vertical axis down until the box is fully below the floor slab, then look down from above → the opaque box is still drawn on top of the slab. The floor should occlude the submerged box.
- evidence: read
- severity: medium
- size: design
- cause: unconditional floor-first painter order
- confidence: sure

## Replay starts with whichever selection survived the previous run
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)
- scenario: Select a box, start recording, press Delete, stop, and replay → the snapshot brings the box back, but the selection is empty after the original deletion. The recorded Delete therefore has no operand. Replay should restore the recording's initial selection.
- evidence: read
- severity: medium
- size: function
- cause: baseline omits session selection
- confidence: sure

## Replay loses the undo entries a recording starts with
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:38 (restoreBaseline)
- scenario: Move a box before recording, then record a canvas undo shortcut and replay → loadState restores the moved box and clears history, so the replayed undo cannot return the box to its original position. The same shortcut should have the same undo entry available.
- evidence: read
- severity: medium
- size: design
- cause: scene snapshot omits starting history
- confidence: sure

## Changing tools on the canvas after recording changes what the same drag replays
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)
- scenario: Activate the box tool with R before Record, record a drag that inserts a box, stop, then activate the hand tool before Replay → the restored document and camera are correct but the drag pans because the active tool is still Hand. The recording should start from the captured tool state.
- evidence: read
- severity: medium
- size: function
- cause: baseline omits active tool
- confidence: sure

## History changes made through the panel disappear from a recording
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)
- scenario: Record a canvas edit, then click Start of history in the adjacent panel before stopping → recording captures the edit and omits the panel click, so replay leaves the edit applied even though the recorded session ended with it undone. The panel should be disabled during the canvas-only recording or its commands captured.
- evidence: read
- severity: medium
- size: function
- cause: active document mutations outside the recorded surface
- confidence: sure

## The viewer gives the macOS zoom shortcut on every platform
- where: apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:46 (ViewerApp)
- scenario: Open the viewer on Windows or Linux → the instruction says Cmd+scroll even though the zoom binding uses the platform's Ctrl modifier there. The viewer should show the shortcut that works on the reader's platform.
- evidence: read
- severity: low
- size: line
- cause: hard-coded platform modifier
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

<!-- done: 9 findings, files read: 49 -->
