## Stopping a replay mid-gesture leaves the replayed press held on the canvas
- where: apps/draw/src/recording/session.ts:81 (play, the `replay.abort()` path; also the teardown at :58)
- scenario: play a recording of a drag and press Play again (or unmount) while the drag is replaying → the replay stops after a synthetic `pointerdown` with no `pointerup`/`pointercancel`, and any replayed `keydown` with no `keyup`. The canvas dispatcher keeps a gesture in flight for that pointerId (the mouse's own id, 1) and the user's next real press lands on a half-finished drag or preview. Stopping should cancel every press the replay still holds (a `pointercancel` per held pointer, a `keyup` per held key).
- evidence: read (replayRecording returns on `signal.aborted` with no cleanup; HeldPresses tracks the held presses but nothing releases them)
- severity: medium
- fix: apps/draw/src/replay.ts
- size: function
- cause: abort path releases no held input
- confidence: likely

## Keys typed into the app's chrome are recorded and replayed onto the canvas
- where: apps/draw/src/recorder.ts:286 (start, key listeners on `document`) with :240 (handleKey)
- scenario: pointer input is heard only on the canvas (session passes `surface: canvas`), but keys are heard on all of `document`, filtered only by `isEditableTarget`. Focus a toolbar button, menu or listbox and press Enter, Space or an arrow key → recorded with `target: 'other'`; the click that focused the chrome is not recorded, and replay falls back to dispatching the key on the canvas, where arrows nudge the selection and Enter/Space trigger canvas bindings. The replay does something the user never did. Keys aimed outside the canvas should be dropped, as presses there are.
- evidence: read
- severity: medium
- fix: apps/draw/src/recorder.ts
- size: line
- cause: key scope wider than pointer scope
- confidence: likely

## Recording drops pen pressure, tilt and twist, so a stylus stroke replays as a mouse stroke
- where: apps/draw/src/recorder.ts:205 (handlePointer)
- scenario: draw with a pen on a tablet. The gesture samples carry `pressure`/`tilt` (`packages/gestures/src/recognizer/samples.ts:68`, `stylusOf`), but the recorder keeps only position, buttons, modifiers, type and id → replay builds PointerEvents with default pressure (0.5 while pressed) and no tilt, so a pressure-varying stroke replays at constant width.
- evidence: read (recorder fields); that the pencil's width reads pressure is inferred
- severity: low
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: function
- cause: stylus fields not captured
- confidence: likely

## Wheel events are recorded without `deltaMode`
- where: apps/draw/src/recorder.ts:226 (handleWheel)
- scenario: a wheel event in line or page mode (`deltaMode` 1 or 2, as Firefox and some wheel drivers send) is stored as bare `deltaX`/`deltaY` → replay builds a pixel-mode WheelEvent, so a 3-line scroll replays as a 3-pixel one and a zoom replays far smaller.
- evidence: read (neither recorder nor `buildWheelEvent` in replay.ts carries deltaMode)
- severity: low
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: line
- cause: deltaMode not captured
- confidence: likely

## The legacy-paint migration deletes every `strokeWidth` key in a loaded scene
- where: apps/draw/src/persistence.ts:66 (migrateLegacyPaint)
- scenario: the walk visits every object in the decoded snapshot (node data, page metadata, anything nested) and deletes `strokeWidth` wherever it appears, whether or not a string `stroke` sits beside it. Node data that legitimately keeps a numeric `strokeWidth` beside an object stroke or no stroke at all (e.g. plot's quadrant config, `packages/plot/src/quadrant/types.ts:7`, or a consumer node type) loses it on every reload, clipboard paste and recording replay. It should only drop `strokeWidth` when it folded it into a string `stroke`.
- evidence: read
- severity: low
- size: line
- cause: unconditional delete
- confidence: likely

## A snapshot that throws at Record leaves the recorder marked recording with no listeners
- where: apps/draw/src/recorder.ts:271 (start)
- scenario: `active = true` is set before `snapshotScene()` runs; if it throws (an encode failure in `encodeSnapshot(scene.toJSON())`), no listeners attach, `toggle` rejects into a `void` (unhandled rejection, no toast), and `host.changed()` never runs. The Record button shows inactive while `isRecording()` is true; the next press "stops" and saves an empty recording. `active` should be set only after the snapshot succeeds, and toggle should report the failure.
- evidence: read
- severity: low
- fix: apps/draw/src/recording/session.ts
- size: function
- cause: state set before fallible step
- confidence: likely

## Files read
apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recorder.ts
apps/draw/src/recording/contribution.tsx
apps/draw/src/recording/depSchemaAugmentation.ts
apps/draw/src/recording/session.ts

<!-- done: 6 findings, files read: 6 -->
