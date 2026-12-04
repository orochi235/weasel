## A throwing `snapshotScene` leaves the recorder stuck "recording" with no listeners
- where: apps/draw/src/recorder.ts:268 (createRecorder → start)
- scenario: `start()` sets `active = true` before calling `snapshotScene()`. If `snapshotScene` throws (the session passes `host.snapshot`, which serializes the scene), the throw skips attaching the listeners. After that, `isRecording()` returns true, the Record action shows as active and Play is disabled, but nothing is being captured. `toggle()` rejects under `void read(deps)?.toggle()` as an unhandled rejection, and `host.changed()` never fires, so the UI doesn't redraw. The next F9 "stops" a recording that has no events. Expected: take the snapshot before setting `active`, or roll back on a throw.
- evidence: read
- severity: medium
- fix: apps/draw/src/recorder.ts, apps/draw/src/recording/session.ts
- size: function
- cause: state committed before a fallible step
- confidence: likely

## Every event's `t` includes the time the baseline snapshot took
- where: apps/draw/src/recorder.ts:258 (createRecorder → start)
- scenario: `startTime = clock()` is taken before `snapshotScene()` runs, and no listener is attached until the snapshot finishes. On a large drawing where `scene.toJSON()` takes 300 ms, the first event lands at t ≥ 300. A realtime replay then waits that long after `beforeFirstEvent` before anything happens, and the delay is a fact about serialization, not about the user. Expected: set `startTime` after the snapshot, just before attaching the listeners.
- evidence: read
- severity: low
- size: line
- cause: clock started before the slow step
- confidence: sure

## `stop()` when not recording returns the previous recording's scene, profile and viewport
- where: apps/draw/src/recorder.ts:279 (createRecorder → stop)
- scenario: Record, stop, then call `stop()` again. The returned `Recording` has `events: []` but keeps the last session's baseline `scene`, `profile` and `viewport`, and the `startedAt` of that earlier run. Replaying it restores the old baseline. Expected: an inactive stop returns `scene: null`, or the fields are cleared at stop.
- evidence: read
- severity: low
- size: line
- cause: module state not cleared at stop
- confidence: sure

## Pointermoves drop `button`/`buttons`, so chorded presses mid-drag are lost on replay
- where: apps/draw/src/recorder.ts:204 (handlePointer, pointermove branch)
- scenario: The comment says `button`/`buttons` "don't change from the matching pointerdown". That's false for mice. Per the Pointer Events spec, pressing a second button during a drag fires `pointermove` (button = 2, buttons = 3), not `pointerdown`. The recorder keeps only x/y/m on moves, so replay sees the original press's buttons throughout. Any binding that reacts to a chorded button, or the dispatcher's own `buttons === 0` checks, replays differently. Expected: record `button`/`buttons` on a move whenever they differ from the held press.
- evidence: read
- severity: low
- size: function
- cause: invariant assumed that pointer events don't hold
- confidence: likely

## Pressure and tilt aren't recorded, so a stylus pencil stroke replays with different samples
- where: apps/draw/src/recorder.ts:221 (handlePointer)
- scenario: The pencil tool's samples carry `pressure`/`tiltX`/`tiltY` straight from the PointerEvent (packages/path-tools/src/pencil/usePencilTool.tsx:12–26). The recorder stores neither, on presses or moves. A recorded pen stroke replays with the synthetic event's default pressure, so the stored samples differ from the original drawing's. Expected: record `pressure`/`tiltX`/`tiltY` (at least when `pointerType` is `pen`).
- evidence: read
- severity: low
- fix: apps/draw/src/recorder.ts, apps/draw/src/replay.ts
- size: function
- cause: event fields omitted
- confidence: likely

## `migrateLegacyPaint` deletes every `strokeWidth` key at any depth, legacy or not
- where: apps/draw/src/persistence.ts:68 (migrateLegacyPaint)
- scenario: `if ('strokeWidth' in obj) delete obj.strokeWidth;` runs on every object the walk visits, whether or not that object held a legacy string `stroke`. Draw's migration runs on every load and every clipboard paste. Any current data with a `strokeWidth` field loses it on reload, such as a plot config carrying `strokeWidth` (packages/plot/src/quadrant/types.ts:7) or any consumer data under a node. Expected: delete it only beside the legacy `stroke` string it belonged to.
- evidence: read
- severity: low
- size: line
- cause: migration not scoped to the legacy shape
- confidence: likely

## Play doesn't recheck `recording` after the picker resolves
- where: apps/draw/src/recording/session.ts:85 (play)
- scenario: `play()` checks `recorder.isRecording()` before `await host.pick()`, but afterward rechecks only `replay` and the canvas. While the pick is pending, `replay` is still null, so `toggle()` (F9 or the Record button, for a picker that isn't a modal native dialog) can start a recording. The replay then runs while recording, and the recorder captures the replay's synthetic events into the new recording. Both actions show active at once. Expected: return when `recorder.isRecording()` after the pick too.
- evidence: read
- severity: low
- size: line
- cause: precondition not rechecked after await
- confidence: likely

## Files read
apps/draw/src/persistence.ts
apps/draw/src/prefs.ts
apps/draw/src/recorder.ts
apps/draw/src/recording/contribution.tsx
apps/draw/src/recording/depSchemaAugmentation.ts
apps/draw/src/recording/session.ts

<!-- done: 7 findings, files read: 6 -->
