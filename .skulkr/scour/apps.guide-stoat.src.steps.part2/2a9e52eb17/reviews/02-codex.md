## The split can use all the space reserved for the right view
- where: apps/guide-stoat/src/steps/37-views/Views.tsx:23 (ViewsEditor)
- scenario: Open the chapter in a 500 CSS pixel window or drag the seam past 500 pixels in that window. The left pane cannot shrink and its width can reach 600 pixels, leaving the right canvas no usable width even though the example is meant to show two views.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/37-views/Views.css
- size: function
- cause: split limits are independent of available width
- confidence: sure

## The first document can lose its second pane to the splitter
- where: apps/guide-stoat/src/steps/38-sessions/Sessions.css:35 (.sessions-pane--left)
- scenario: Open First on a 375 CSS pixel phone. The left pane reserves 400 pixels before the seam and the right pane receives zero remaining space, so the reader cannot use the second session. A narrow layout needs usable space for both panes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/38-sessions/Sessions.tsx
- size: function
- cause: nonshrinking fixed width and no narrow layout
- confidence: sure

## The floor never occludes a box dragged underneath it
- where: apps/guide-stoat/src/steps/45-3d/renderer.ts:93 (createRoomLayer)
- scenario: Select the red box and use the Y handle to lower it wholly beneath the floor slab. Viewed from the opening camera, the box can still be drawn over the slab because the floor is always painted first. The opaque slab should hide a box directly underneath it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed floor paint order despite unconstrained vertical moves
- confidence: sure

## Editing Off still lets the history panel change the document
- where: apps/guide-stoat/src/steps/48-feature/Feature.tsx:75 (FeatureApp)
- scenario: Move a box, uncheck Editing, then pick Start of history. HistoryPanel still calls jumpToHistoryIndex on the mutable scene and moves the box back, despite the switch promising the player behavior where nothing edits the document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/HistoryPanel.tsx
- size: function
- cause: editing switch only gates canvas features
- confidence: sure

## The registry inspector can leave the canvas no width
- where: apps/guide-stoat/src/steps/49-registry/Registry.tsx:25 (RegistryApp)
- scenario: At a 375 CSS pixel viewport the reader can drag the inspector toward its 420-pixel maximum. The inspector cannot shrink and the canvas flex item can collapse to zero, removing the editing surface from the example.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/49-registry/Registry.css
- size: function
- cause: inspector resize ignores available width
- confidence: sure

## Replay applies selection-dependent input to the current selection
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)
- scenario: Select an existing box, start recording, press Delete, then stop and replay. The baseline restores the box but does not restore its selection. loadState keeps only the current surviving selection, which is empty after deletion, so the same Delete cannot reproduce the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection is omitted from the baseline
- confidence: sure

## Replay cannot reproduce an opening Undo
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:38 (restoreBaseline)
- scenario: Move a box before recording, start recording and use the canvas Undo shortcut, then stop and replay. The baseline restores the post-move document but loadState clears the history entry, so the replayed Undo leaves the box in its moved position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: baseline saves document state without history
- confidence: sure

## The viewer gives Windows and Linux users the wrong zoom modifier
- where: apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:46 (ViewerApp)
- scenario: Open the viewer on Windows or Linux and follow the displayed Cmd+scroll instruction. The default mod-wheel binding uses Ctrl there. The visible instructions should name the platform's modifier.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hard-coded macOS modifier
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

<!-- done: 8 findings, files read: 49 -->
