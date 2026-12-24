## Replay starts with the current selection instead of the recorded selection
- where: apps/draw/src/recording/baseline.ts:42 (baselineOf)
- scenario: Select rectangle A before hitting Record, then press Delete as the first recorded action. Undo the deletion, deselect A, and play the recording. The baseline restores A's geometry, but its snapshot omits selection and scene.loadState only retains currently selected IDs that survive the load. Delete now acts on an empty selection instead of deleting A.
- evidence: read
- severity: medium
- fix: apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: baseline omits selection
- confidence: sure

## Finishing a replay can lose the selection from before Play
- where: apps/draw/src/recording/baseline.ts:64 (baselineOf)
- scenario: With the default restore behavior, select a shape created since the recording was made and play that older recording. Loading the earlier scene drops the selected ID because that shape does not exist there. The cleanup reloads the newer scene, so the shape comes back, but its selection is gone because the pre-Play snapshot did not retain it.
- evidence: read
- severity: low
- fix: apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts
- size: function
- cause: restore callback captures only scene serialization, view, and tool
- confidence: sure

## Polygon replay uses the side count from Play time
- where: apps/draw/src/recording/baseline.ts:42 (baselineOf)
- scenario: Record a drag with the polygon tool set to five sides. Set the tool to seven sides and play the earlier recording. The baseline switches to Polygon, but the insert action reads the live tool options, so the same drag draws a heptagon where the original drew a pentagon. A recording that adjusts the side count mid-drag also starts its adjustments from the live count.
- evidence: read
- severity: medium
- fix: apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: tool identity is saved without its option values
- confidence: sure

## The None pointer-movement profile still keeps some pointer moves
- where: apps/draw/src/prefs.ts:201 (PREFS)
- scenario: Choose “None” for pointer movement, start a drag with one mouse button, and press or release a second button without releasing the first. Browsers report that change as a pointermove, and the events-only profile deliberately retains it. The preference should describe that button-transition exception so the saved pointermove records agree with the setting's wording.
- evidence: read
- severity: low
- size: line
- cause: profile label omits button-transition exception
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts

<!-- done: 4 findings, files read: 3 -->
