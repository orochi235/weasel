## Replay preferences incorrectly say that undo history is lost
- where: apps/draw/src/prefs.ts:219 (PREFS)
- scenario: Draw a rectangle, play a recording with “Put my drawing back” selected, and let the replay finish. The preference says the prior undo history is lost, but the restored drawing can still undo the rectangle because replay pairs and restores its history.
- evidence: read
- severity: low
- fix:
- size: line
- cause: preference copy predates history restoration
- confidence: sure

## Replay uses the receiver's entered group instead of the recorded one
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Enter a group, start recording, then draw a rectangle inside the group. Leave the group and play the file with “Keep the replay's drawing.” The group still exists in the reloaded scene, but the replay inserts the rectangle at the root because the entered-group store was never captured or set. Conversely, playing a root-level recording while its group is entered can insert the rectangle into that group.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts
- size: design
- cause: entered-group scope is outside the replay baseline
- confidence: sure

## Replay loses the selected anchors in Path Edit
- where: apps/draw/src/recording/baseline.ts:121 (baselineOf)
- scenario: In Path Edit, select a path's anchors, start recording, and press Delete to remove them. Play the file in a fresh editor. The baseline reopens Path Edit on the path and restores the node selection, but the path-edit host has no selected anchors, so the delete cannot remove the recorded anchors. Playing a recording that opens a different path can also clear the user's original selected anchors, which “Put my drawing back” does not restore.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts
- size: design
- cause: only node selection is captured
- confidence: sure

## Leaving the recorded Path Edit mode activates the receiver's previous tool
- where: apps/draw/src/recording/baseline.ts:80 (apply)
- scenario: Enter Path Edit from Rectangle, start recording, leave Path Edit with Escape, then drag to draw a rectangle. Play from Hand. The baseline enters Path Edit while Hand is active, so the mode's tool follower remembers Hand as the tool to restore on Escape. The same drag pans the view.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/recording/useRecording.ts, packages/routing/src/tools/useModeDefaultTool.ts
- size: design
- cause: baseline saves the mode's current tool without the tool displaced at entry
- confidence: sure

## A recorded Undo or Redo cannot reach the edits that preceded Record
- where: apps/draw/src/recording/baseline.ts:114 (baselineOf)
- scenario: Draw a rectangle, start recording, then press the canvas Undo shortcut. The recorded keystroke removes the rectangle in the original session. During playback the scene load clears history and the baseline supplies no paired stack, so Undo leaves the rectangle in place. Redo likewise cannot reconnect to an edit undone before Record.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts
- size: design
- cause: recording snapshots omit the starting undo and redo stacks
- confidence: sure

## Replay uses the current snapping preferences for recorded gestures
- where: apps/draw/src/recording/baseline.ts:120 (baselineOf)
- scenario: Enable grid snapping, record a rectangle drag whose endpoints snap to grid lines, then disable Snapping and play the file. Replay restores the recorded tool options but `useGrid` and the canvas still read the current view preferences, so the same pointer coordinates produce a rectangle at different coordinates.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/editorTarget.ts, apps/draw/src/recording/useRecording.ts, apps/draw/src/prefs.ts, packages/replay/src/recording.ts
- size: design
- cause: gesture-affecting preferences are outside the baseline
- confidence: sure

## An unreadable replay baseline can cancel an in-progress SVG import
- where: apps/draw/src/recording/baseline.ts:153 (baselineOf)
- scenario: Start importing an SVG, then choose an input recording whose outer format validates but whose scene cannot be decoded or has no node list. The replay never loads its scene, yet the catch reloads the current drawing through `putBack`. That reload advances the document replacement token in `useRecording`, so a pending `importSvgFile` silently drops its result even though Play failed before replacing the drawing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rollback runs even when baseline preparation threw before any editor mutation
- confidence: sure

## Older recordings exit the current mode despite the baseline's compatibility rule
- where: apps/draw/src/recording/baseline.ts:76 (apply)
- scenario: Set “Undo inside a mode” to “The document's history,” open Path Edit, and play an older recording without a `mode` field whose scene still has that path. The shared `RecordingBaseline` contract says an absent mode keeps the current mode. Play passes the journal check but exits Path Edit unconditionally, then skips re-entry because the field is absent.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absent mode falls through to normal after the unconditional exit
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts
apps/draw/src/recording/editorTarget.ts

<!-- done: 8 findings, files read: 4 -->
