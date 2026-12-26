## Replay preferences say undo history is discarded when it is restored
- where: apps/draw/src/prefs.ts:219 (PREFS)
- scenario: Draw a rectangle, play a recording with “Put my drawing back,” then press Undo. The rectangle can still be undone because replay restored its paired history. The preference says that history is lost.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale preference description
- confidence: sure

## Undo of an edit made before Record has no effect in playback
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Draw a rectangle, start recording, press the canvas Undo shortcut, then stop. The rectangle disappears while recording. Play loads a baseline containing the rectangle and clears history through scene.loadState. The recorded Undo has no entry to take back, so the rectangle stays.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: recorded baseline omits paired history
- confidence: sure

## Leaving Path Edit during playback can restore a different tool
- where: apps/draw/src/recording/baseline.ts:82 (apply)
- scenario: Enter Path Edit from Select, start recording, and press Escape. The live editor returns to Select. Play the file while Rectangle is active. Entering Path Edit during baseline restore makes the mode-tool follower remember Rectangle, so the recorded Escape returns to Rectangle and a subsequent recorded drag can draw a rectangle instead of selecting.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, packages/routing/src/tools/useModeDefaultTool.ts, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: baseline omits the tool displaced by the mode
- confidence: sure

## Playback drops the anchor selection present at Record
- where: apps/draw/src/recording/editorTarget.ts:43 (editorRecordingParts)
- scenario: Select an anchor of a path in Path Edit, start recording, and press Delete. On replay in a fresh tab, the mode and node return, but the path-edit host has no selected anchors. The recorded Delete cannot remove the anchor. The stored scene selection contains node IDs only.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/baseline.ts, apps/draw/src/useEditorAmbient.ts, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: mode baseline omits anchor selection
- confidence: sure

## Play resets the discard point of a Path Edit session
- where: apps/draw/src/recording/baseline.ts:128 (baselineOf)
- scenario: With “Undo inside a mode” set to “The document's history,” enter Path Edit and move an anchor. Play a recording with “Put my drawing back,” then use Cmd+Escape to discard Path Edit. The moved anchor stays in place. The original session had no journal, so Play admitted it and closed it. Restoring history and reentering Path Edit starts a new history observer after the move that Discard was supposed to take back.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, packages/modes/src/machine.ts
- size: design
- cause: live mode history session replaced on restore
- confidence: sure

## Replay uses current snapping settings for recorded drags
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: With grid snapping enabled, record dragging a rectangle close enough to a grid intersection for it to snap. Disable snapping and play the file. The same pointer positions run with the current snap sources and the rectangle lands off-grid because the baseline carries tool options but no snapping settings.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/Workspace.tsx, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: gesture-affecting preferences omitted from baseline
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts
apps/draw/src/recording/editorTarget.ts

<!-- done: 6 findings, files read: 4 -->
