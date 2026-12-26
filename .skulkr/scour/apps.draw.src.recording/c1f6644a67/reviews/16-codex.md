## Replay preferences incorrectly say undo history is lost
- where: apps/draw/src/prefs.ts:219 (PREFS)
- scenario: Make an undoable edit, play a recording with Put my drawing back selected, then end playback. The preference says the undo history is lost, but replay pairs the original history with its scene and restores it with the drawing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale preference description
- confidence: sure

## A recording that starts in Path Edit leaves it under the playback user's tool
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Activate Select, enter Path Edit, start recording, press Escape and move a shape. Play the recording while Rectangle is active. The mode-default-tool follower saves Rectangle when replay enters Path Edit, so the recorded Escape switches to Rectangle and the drag draws a shape instead of moving one.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, packages/replay/src/recording.ts, packages/routing/src/tools/useModeDefaultTool.ts
- size: design
- cause: baseline omits the tool the mode displaced
- confidence: sure

## Playback replaces the tool that leaving the user's restored Path Edit returns to
- where: apps/draw/src/recording/baseline.ts:130 (baselineOf)
- scenario: Set Undo inside a mode to The document's history, enter Path Edit from Select, then play a recording that ends in normal mode with Rectangle active. Restore re-enters Path Edit while Rectangle is active. The restored editor looks the same until Escape, when Rectangle comes back instead of Select.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, packages/routing/src/tools/useModeDefaultTool.ts
- size: design
- cause: restoration omits the mode's return tool
- confidence: sure

## Replay inherits the current group scope and omits the recorded one
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Enter a group, record a click on one of its children, then leave the group and play the recording over the same drawing. The scene reload restores all the nodes but never re-enters the group, so normal hit testing can select the group rather than its child. Conversely, playing over the same drawing with a group already entered can keep that group's scope even when the recording began outside it.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, packages/replay/src/recording.ts
- size: design
- cause: entered-group state is stored outside the snapshot
- confidence: sure

## Replay does not restore the selected anchors it began with
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: In Path Edit select several anchors, start recording, and delete the selected anchors. Play after editing another path. The baseline opens the original path and restores the selected nodes, but the path-edit host has no selection for those anchors, so the same delete does not remove them.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/useEditorAmbient.ts, packages/replay/src/recording.ts
- size: design
- cause: snapshot captures node selection only
- confidence: sure

## Replay starts with an empty undo and redo stack
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Draw a rectangle, start recording, and press Undo. Playback loads the rectangle but clears the scene's history, so the recorded Undo leaves the rectangle in place. The snapshot needs the history that was available when recording began.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: history is captured only for the editor being set aside
- confidence: sure

## Restoring the editor after replay drops undoable ruler guide changes
- where: apps/draw/src/recording/editorTarget.ts:55 (editorRecordingParts)
- scenario: Drag a guide out of the ruler, play a recording with Put my drawing back selected, then press Undo. The guide is still present, but its undo entry was dropped by history serialization. Undo can now act on an older drawing edit instead of removing the guide.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts, packages/core/src/core/persistence/sceneDocument.ts
- size: design
- cause: persistence history excludes session-only guide operations
- confidence: sure

## The default restore policy leaves guides made by the replay behind
- where: apps/draw/src/recording/baseline.ts:137 (baselineOf)
- scenario: With rulers visible, record dragging out a guide. Remove the guide, then play with Put my drawing back selected. The end of playback reloads the original drawing, but the new guide stays in the ruler's live store and still affects snapping.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/Workspace.tsx, packages/editor/src/useEditorRulers.ts
- size: design
- cause: restore reloads the scene without restoring the guide store
- confidence: sure

## The All of it preference still drops ordinary pointer moves
- where: apps/draw/src/prefs.ts:208 (PREFS)
- scenario: Select All of it and record mouse movement with successive pointer events 8 ms apart. Draw supplies only the profile and leaves the recorder's 16 ms throttle in effect, so a move 8 ms after a kept move is discarded, even in full mode.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/useRecording.ts
- size: line
- cause: full profile still uses default throttle
- confidence: sure

## A saved symmetry group replays without live symmetry
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Turn on symmetry, start recording and draw a rectangle. Reopen Draw and play the file. The baseline restores the symmetry group but does not activate it, so the rectangle is inserted on the page instead of in the group that creates its mirrored copy.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/Workspace.tsx, packages/replay/src/recording.ts, packages/symmetry/src/useSymmetrySession.ts
- size: design
- cause: active symmetry group is held outside the scene
- confidence: sure

## Replay uses the current snapping preference for recorded gestures
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Turn snapping on, record placing a path vertex close enough to snap to an existing anchor, turn snapping off, then play. The restored drawing still has the target anchor, but the replay places the vertex at the unsnapped pointer coordinate.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/useEditorAmbient.ts, packages/replay/src/recording.ts
- size: design
- cause: baseline overrides tool options but omits snapping settings
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts
apps/draw/src/recording/editorTarget.ts

<!-- done: 11 findings, files read: 4 -->
