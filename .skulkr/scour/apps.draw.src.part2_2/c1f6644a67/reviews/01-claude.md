## play() starts a replay over a recording begun while the file picker was open
- where: apps/draw/src/recording/session.ts:94 (createRecordingSession → play)
- scenario: Play is pressed while nothing is recording, so `play()` awaits `host.pick()`. `replay` stays null for the whole wait, so `toggle()` (F9 or the Record button, which is enabled because `playing` is false) can start a recording. When the pick resolves, the guard after it checks `replay` and the canvas but not `recorder.isRecording()`. The replay then runs with the recorder live, and the replayed input lands inside the new recording. A file input whose cancel is never reported leaves this window open indefinitely. What should happen: the guard after the pick also returns while a recording is running, as the guard before the pick already does.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/session.ts
- size: line
- cause: the post-await guard omits the recording check
- confidence: sure

## Files read
apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recorder.ts
apps/draw/src/recording/contribution.tsx
apps/draw/src/recording/depSchemaAugmentation.ts
apps/draw/src/recording/session.ts

<!-- done: 1 findings, files read: 6 -->
