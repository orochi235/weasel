## A recording started while the Play file picker is open is not checked for, so the replay runs into it
- where: apps/draw/src/recording/session.ts:90 (play)
- scenario: Play opens `host.pick()`; `playing` stays false until a file is chosen, so `record.toggle` stays enabled (contribution.tsx `enabled`) and F9 or the Record button can start a recording while the picker is pending (e.g. in the settle window after focus returns, or with an in-app picker). When the file resolves, play checks only `!blob || replay || canvas() !== target` and replays anyway: the replay's synthetic events land on the canvas surface the recorder is listening on, so the new recording captures the replay, and its baseline is the pre-restore scene. Should bail (or refuse) when `recorder.isRecording()` after the pick, as it does before it.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/session.ts
- size: line
- cause: post-await guard omits the recording check
- confidence: likely

## `start()` marks the recorder active before the snapshot runs, so a throwing snapshot leaves it "recording" with no listeners
- where: apps/draw/src/recorder.ts:268 (start)
- scenario: `active = true` is set, then `startOpts.snapshotScene()` runs (draw's `encodeSnapshot(scene.toJSON())`); if it throws, no listeners attach, `toggle` rejects before `host.changed()` (the `void` in the action makes it an unhandled rejection), the UI still shows not-recording while `isRecording()` is true, and the next F9 "stops" and saves an empty recording instead of starting one. Should take the snapshot before setting `active`, or reset on throw.
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts
- size: line
- cause: state committed before fallible step
- confidence: sure

## Files read
apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recorder.ts
apps/draw/src/recording/contribution.tsx
apps/draw/src/recording/depSchemaAugmentation.ts
apps/draw/src/recording/session.ts

<!-- done: 2 findings, files read: 6 -->
