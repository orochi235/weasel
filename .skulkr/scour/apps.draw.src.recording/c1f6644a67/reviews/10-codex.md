## The recording preferences misstate which pointer moves are kept
- where: apps/draw/src/prefs.ts:198 (PREFS)
- scenario: Choose “All of it” and record ordinary mouse motion at intervals shorter than 16 ms. The recorder still drops samples through its default throttle. Choose “None” and change mouse buttons while a press is held, and a pointermove carrying the changed button state can still be recorded. The options should describe sampling and the button-transition exception.
- evidence: read
- severity: low
- fix:
- size: line
- cause: profile labels omit shared sampling rules
- confidence: sure

## The legacy preference import is skipped when localStorage is inaccessible at startup
- where: apps/draw/src/prefs.ts:267 (importLegacyPrefs)
- scenario: Startup calls importLegacyPrefs once. If the localStorage getter fails at startup, pageLocalStorage supplies undefined and the import returns without registering for the store's first successful read. If storage becomes accessible again in that session, the per-leaf store can recover while the user's v2 preferences stay unapplied until another startup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: storage handle resolved before read recovery
- confidence: likely

## Replay can leave the recorded drawing open when it ends in an edit mode
- where: apps/draw/src/recording/baseline.ts:66 (baselineOf)
- scenario: With “Put my drawing back” selected, replay a recording that double-clicks a shape to enter path edit and ends before exiting the mode. The mode machine still owns its default undo journal. The returned cleanup calls scene.loadState while that journal is open, so core throws and the replay drawing stays open. Releasing held pointers and keys at the end of replay does not exit a latched edit mode.
- evidence: read
- severity: medium
- fix: apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts
- size: design
- cause: cleanup does not unwind the replay's edit mode before loading
- confidence: sure

## Restoring a replay cannot put back an editor with no active tool
- where: apps/draw/src/recording/baseline.ts:64 (baselineOf)
- scenario: Use a RecordingTarget whose tool() returns null before Play, as permitted by the target interface, and replay a baseline naming rect. Play activates rect. The cleanup reuses a recording snapshot with the tool field omitted, so apply skips the tool and leaves rect active instead of clearing it.
- evidence: read
- severity: low
- fix: apps/draw/src/useEditorAmbient.ts, apps/draw/src/recording/useRecording.ts
- size: design
- cause: undo snapshot conflates no active tool with an unspecified tool
- confidence: sure

## Files read

apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recording/baseline.ts

<!-- done: 4 findings, files read: 3 -->
