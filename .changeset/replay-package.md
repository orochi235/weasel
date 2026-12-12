---
'@weasel-js/replay': minor
---

New package `@weasel-js/replay` records the pointer, wheel and key input a surface receives into a file, and replays it.

`createInputRecorder({ canvas, surface, skipKey })` records between `start()` and `stop()`, keeping pointer moves by profile (`gesture-only`, `full` or `events-only`) and a baseline of the scene and camera from `snapshotScene`. `replayRecording(recording, { canvas, mode, signal })` dispatches the events again at recorded pace (`realtime`) or a frame per event (`flush`). `serializeRecording` writes a gzipped file and `deserializeRecording` reads one, gzipped or plain. `createRecordingSession(host, { recordKey, filePrefix })` ties them to an app's save, pick and restore.

`@weasel-js/replay/canvas` has `createRecordingContribution(session, { id, group })`, a `<SceneCanvas ambient>` entry that sources the `recording` dep and registers the `replay.record` and `replay.play` actions, Record bound to the session's `recordKey`.

<!-- entry: rank=10 api new pick -->
