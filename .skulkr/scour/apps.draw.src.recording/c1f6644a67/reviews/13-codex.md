## A replay that ends in path edit cannot put the original drawing back
- where: apps/draw/src/recording/baseline.ts:51 (baselineOf, apply)
- scenario: With the default in-mode undo and “Put my drawing back” settings, record entering path edit on a shape and stop recording while that mode is open. Exit the mode before playing the file. The replay ends with a path-edit journal open, and the put-back callback calls loadState against that journal. Core rejects the load, so the replay drawing remains open instead of the original drawing returning. Starting Play while a path-edit journal is already open also fails at the same call.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/useEditorAmbient.ts
- size: design
- cause: baseline replacement leaves mode journals open
- confidence: sure

## Replay starts with the player's selection instead of the recorded selection
- where: apps/draw/src/recording/baseline.ts:43 (baselineOf, snapshot)
- scenario: Select a rectangle, start recording, press Delete, then stop. Undo the delete and clear the selection before playing the file. The baseline reloads the rectangle but carries no selection, and loadState only retains selection IDs already legal in the loaded scene. Delete therefore has no target on replay. The rectangle should be deleted as it was during recording.
- evidence: read
- severity: medium
- fix: apps/draw/src/recording/useRecording.ts, apps/draw/src/useEditorAmbient.ts, packages/replay/src/recording.ts
- size: design
- cause: initial selection omitted from replay state
- confidence: sure

## Pointer recording settings misstate which movements are kept
- where: apps/draw/src/prefs.ts:198 (PREFS)
- scenario: Choose “All of it” and move a high-report-rate mouse across the canvas. MoveSampler still drops moves closer than the default 16 ms to a kept move. Choose “None” and press or release a second mouse button during a drag. PointerLog still keeps the movement event reporting the button change. The labels should describe sampling and the button-change exception.
- evidence: read
- severity: low
- size: line
- cause: absolute labels for sampled profiles
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts

<!-- done: 3 findings, files read: 3 -->
