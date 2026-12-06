## Recorder drops a wheel event's `deltaMode`, so line- or page-mode wheels replay at the wrong magnitude
- where: apps/draw/src/recorder.ts:239 (handleWheel)
- scenario: In Firefox a mouse wheel fires `deltaMode: 1` (lines), `deltaY: 3`. The engine scales by mode (`packages/ui-input/src/wheel.ts:17`, 16 px a line), so live it zooms or scrolls by 48 px. The recorder stores only `deltaX`/`deltaY`, and replay's `new WheelEvent` (apps/draw/src/replay.ts:107) defaults to `deltaMode: 0`. The replay moves 3 px, 1/16 of what was recorded, and every later pointer position lands on different scene content. It should record `deltaMode` when it isn't 0, and replay should pass it back.
- evidence: read
- severity: medium
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: line
- cause: field missing from the recorded event
- confidence: sure

## Recorder drops stylus pressure and tilt, so a pen-drawn stroke replays at default pressure
- where: apps/draw/src/recorder.ts:220 (handlePointer)
- scenario: The user draws with a pen, and the pressure-to-width mapping in `packages/core/src/core/stylus/stylus.ts` reads `pressure`. The recorded pointer events keep no `pressure`, `tiltX`/`tiltY` or `width`/`height`, so replay synthesizes events with the default pressure (0 or 0.5). The replayed stroke's width profile differs from the recorded one. It should record them when `pointerType === 'pen'` (or when nonzero).
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: function
- cause: field missing from the recorded event
- confidence: likely

## `stop()` on an idle recorder returns the previous recording's scene, viewport and profile
- where: apps/draw/src/recorder.ts:296 (stop)
- scenario: The caller runs `start()` with a snapshot, then `stop()`, then `stop()` again. The second call returns `scene` (the earlier baseline), `viewport` and `profile` from the finished recording, under a new timestamp and with `events: []`. Saving or replaying that result restores a stale scene. An idle stop should return `scene: null`, or the module-level values should be reset in `stop()`.
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts
- size: line
- cause: per-recording state not reset on stop
- confidence: sure

## A `snapshotScene` that throws leaves the recorder `active` with no listeners attached
- where: apps/draw/src/recorder.ts:274 (start)
- scenario: `active = true` is set before `snapshotScene()` runs. If `host.snapshot` throws (for example, `scene.toJSON()` fails on a node it can't serialize), `start` throws before any listener is attached. `isRecording()` then reports true, and the Record button shows active while nothing is captured. Because the throw escapes `toggle` before `host.changed()`, the UI never refreshes. The next F9 stops it and saves an empty recording. Instead, `start` should take the snapshot before setting `active`.
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts
- size: line
- cause: state committed before a fallible call
- confidence: sure

## `play()` doesn't recheck recording after the file picker resolves, so a replay can run into a live recording
- where: apps/draw/src/recording/session.ts:83 (play)
- scenario: The user presses Play, and `host.pick()` is awaited. While the picker is pending, Record is still enabled (its `enabled` checks only `playing`, which is false until a blob arrives), so the user can start a recording. Once a file is picked, the guard `if (!blob || replay || canvas() !== target)` doesn't check `recorder.isRecording()`. The replay starts, and its synthetic canvas events are captured into the live recording. The recording also ends up both "recording" and "playing". The guard should also bail when `recorder.isRecording()` is true.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/session.ts
- size: line
- cause: guard not rechecked after await
- confidence: likely

## Files read
apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recorder.ts
apps/draw/src/recording/contribution.tsx
apps/draw/src/recording/depSchemaAugmentation.ts
apps/draw/src/recording/session.ts

<!-- done: 5 findings, files read: 6 -->
