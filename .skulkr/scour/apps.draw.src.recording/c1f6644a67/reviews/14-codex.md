## Replay preferences incorrectly say Undo history is lost

- where: apps/draw/src/prefs.ts:219 (PREFS.recording.afterPlay)
- scenario: Draw a rectangle, play a recording with “Put my drawing back,” then press Undo. The rectangle is removed because the pre-Play undo stack was restored. The preference description says that stack is lost and can deter users from playing a recording over work they want to keep editing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale description after paired-history restoration
- confidence: sure

## A recorded Undo cannot reach edits made before Record

- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Draw a rectangle, start recording, invoke Undo, and stop. The rectangle disappears during capture. Play that file with “Keep the replay’s drawing.” The rectangle is in the baseline, but scene.loadState clears history and the recording carries no paired stack, so the recorded Undo leaves the rectangle on the page.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, apps/draw/src/recording/editorTarget.ts
- size: design
- cause: recording captures scene data without its undo stack
- confidence: sure

## Replay inherits or loses the entered group that governs picking and insertion

- where: apps/draw/src/recording/editorTarget.ts:30 (editorRecordingParts)
- scenario: Enter a group, start recording, and draw a rectangle. Leave the group before playing the file. The rectangle was inserted into the group during capture, but replay starts with no entered group and inserts it outside. Conversely, playing a root-level recording while a group with the same id is entered can route presses into that group. The entered-group store lives alongside the scene, and scene snapshots and the recording target omit it.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts, apps/draw/src/recording/useRecording.ts, packages/replay/src/recording.ts
- size: design
- cause: entered-group scope omitted from replay state
- confidence: sure

## Playing over Path Edit resets what Discard can take back

- where: apps/draw/src/recording/baseline.ts:128 (baselineOf.restore)
- scenario: Set “Undo inside a mode” to document history, enter Path Edit, move an anchor, then play a recording with “Put my drawing back.” The mode has a history session instead of a journal, so Play leaves it and stops its session. Restore re-enters Path Edit with a fresh session. Cmd+Escape now leaves the anchor in its moved position instead of discarding the pre-Play edit as it would have before Play.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts
- size: design
- cause: journal-only guard misses an open document-history mode session
- confidence: sure

## Replay opens Path Edit without the recorded anchor selection

- where: apps/draw/src/recording/editorTarget.ts:39 (editorRecordingParts)
- scenario: Select an anchor on a path, then start recording and press Delete. Play the recording from a fresh editor with no anchor selection. The recorded mode and scene node selection come back, but the path edit host has no selected anchors, so Delete can take the node-deletion path instead of removing the recorded anchor. The two Delete cases are exercised in packages/path-tools/src/pathEdit/anchorTwins.canvas.test.tsx.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts, apps/draw/src/recording/useRecording.ts, apps/draw/src/useEditorAmbient.ts, packages/replay/src/recording.ts
- size: design
- cause: node selection and mode target omit the path edit host's anchor selection
- confidence: sure

## Replay draws under the current symmetry session instead of the recorded one

- where: apps/draw/src/recording/baseline.ts:114 (baselineOf.snapshot)
- scenario: Turn on symmetry, start recording, and draw a rectangle. Turn off symmetry and play that recording. The symmetry group comes back in the scene, but the active insertion target is kept separately by useSymmetrySession and remains off. The replay inserts a regular rectangle outside the group instead of producing mirrored copies.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/recording/useRecording.ts, apps/draw/src/useSymmetry.ts, packages/replay/src/recording.ts
- size: design
- cause: baseline replaces scene data without restoring the live symmetry target
- confidence: sure

## A drawing gesture can snap to a different position during replay

- where: apps/draw/src/recording/baseline.ts:114 (baselineOf.snapshot)
- scenario: Record a rectangle drag with snapping to the grid enabled and its endpoint close to a grid line. Turn snapping off and replay. The same pointer events now use the unsnapped endpoint because Workspace passes the live view.snapping preference into the canvas. A recording that toggles snapping with its shortcut can also persist that change through “Put my drawing back,” since the teardown only releases tool options.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/recording/useRecording.ts, apps/draw/src/useGrid.ts, packages/replay/src/recording.ts
- size: design
- cause: gesture-affecting view preferences are outside the baseline and its temporary settings
- confidence: sure

## A rejected recording baseline can discard a pending SVG import

- where: apps/draw/src/recording/baseline.ts:152 (baselineOf.restore)
- scenario: While a large SVG import is still reading, play a file with valid replay metadata and view but a baseline whose nodes are invalid. pagedDrawing can throw before apply runs. The catch still reloads the original scene through putBack, and useRecording advances the document-replacement token. The import then sees itself as stale and silently drops even though the replay never replaced the original document.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/useRecording.ts
- size: function
- cause: unconditional rollback triggers document-replacement side effects before any baseline load
- confidence: sure

## Leaving a recorded Path Edit session restores the playback tool instead of the recorded tool

- where: apps/draw/src/recording/baseline.ts:80 (apply)
- scenario: With Select active, enter Path Edit on a selected path, start recording, press Escape, and drag on an empty part of the page. Play from normal mode with Rectangle active. The baseline enters Path Edit, but the mode's tool hook remembers Rectangle as the displaced tool. The recorded Escape restores Rectangle, so the drag creates a shape instead of acting as a Select drag.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, packages/routing/src/tools/useModeDefaultTool.ts, packages/replay/src/recording.ts
- size: design
- cause: baseline captures the tool inside the mode but omits the tool its exit restores
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts
apps/draw/src/recording/editorTarget.ts

<!-- done: 9 findings, files read: 4 -->
