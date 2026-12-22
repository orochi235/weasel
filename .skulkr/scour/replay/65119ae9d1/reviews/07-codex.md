## An ignored field repeat forgets a previously recorded keydown
- where: packages/replay/src/recorder.ts:136 (createInputRecorder)
- scenario: Hold a key after its page keydown was recorded, move focus to an input, and let an unhandled field chord for that same physical key repeat. Dropping the repeat deletes the held-key entry from the original page press. When the key is released in the field, the recorder loses the matching keyup.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: provisional key events share an unqualified held-key flag
- confidence: sure

## Frame recordings describe the outer window's viewport
- where: packages/replay/src/recorder.ts:164 (createInputRecorder.start)
- scenario: Record an embedded canvas from the parent page using the canvas's element as the surface. Event coordinates and canvas origin are in the frame, but viewport metadata describes the parent window instead of the window being recorded.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: viewport sampled from the ambient window
- confidence: sure

## Off-surface drag moves reach the dispatcher but disappear from the recording
- where: packages/replay/src/recorder.ts:170 (createInputRecorder.start)
- scenario: Press near the edge of a canvas with late pointer capture and cross the drag threshold on the first move outside. The dispatcher's document pointer session sees that move and can activate the drag. The recorder only hears moves on the surface, so replay can see a press and release without the move that started the drag.
- evidence: read
- severity: medium
- fix: packages/replay/src/pointerLog.ts
- size: function
- cause: document fallback covers releases but omits held moves
- confidence: sure

## A subscriber stopping on a provisional chord saves the chord before it can be filtered
- where: packages/replay/src/recorder.ts:150 (createInputRecorder)
- scenario: Use subscribe and eventCount to stop at a recording size limit, then reach that limit with Ctrl+A in a text input. The notification runs inside add before the chord is registered for filtering. stop returns a recording containing the field's Ctrl+A, which replay sends to the canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscriber notification precedes chord bookkeeping
- confidence: sure

## Losing window focus leaves recorded held keys active through later input
- where: packages/replay/src/recorder.ts:128 (createInputRecorder)
- scenario: Start a Space-held action, switch windows, let go of Space in the other window, then return and keep working. Recording gets no keyup and its blur handler cancels only pointers. Playback gets a continuous Space hold through later input until end-of-replay cleanup, even if the live host reset held keys on blur.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blur cleanup covers only pointer state
- confidence: sure

## Starting a new attachment leaves a running recording on the old element
- where: packages/replay/src/session.ts:74 (createRecordingSession.attach)
- scenario: Start recording canvas A, attach B, then release A using its returned teardown. A's teardown is now inert, but recorder listeners still point at A and events are classified against B. B's input goes missing and the session can still save A's recording.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attachment replacement leaves active recorder bound to the old surface
- confidence: sure

## An in-flight replay survives attachment replacement
- where: packages/replay/src/session.ts:74 (createRecordingSession.attach)
- scenario: While a recording is loading or playing on A, attach B and call A's teardown. The old play passed its only attachment check before parsing the file, and the old teardown cannot abort it, so it can restore a baseline and dispatch into A after B takes over.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: playback ownership is checked only before loading
- confidence: sure

## Modified versions of the record shortcut are dropped even when bound to another action
- where: packages/replay/src/session.ts:70 (createRecordingSession)
- scenario: Configure F9 for Record and Shift+F9 for a separate editing action. Shift+F9 runs the editing action because the default Record binding matches unmodified F9, but skipKey matches the key name alone, so the edit vanishes from replay.
- evidence: read
- severity: medium
- fix: packages/replay/src/canvas.ts
- size: design
- cause: capture exclusion is independent of which binding takes the key
- confidence: sure

## Aborting from inside replay preparation can hang replay
- where: packages/replay/src/replay.ts:60 (untilAborted)
- scenario: A beforeFirstEvent callback starts async preparation. Its synchronous setup aborts the signal on discovering that the host is closing, then returns a promise waiting for host readiness. untilAborted subscribes after that abort has already fired, so replay waits on the preparation indefinitely instead of resolving on abort.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: abort listener installed after the callback without an aborted-state check
- confidence: sure

## Cleanup keyups report modifier keys as still held
- where: packages/replay/src/replay.ts:171 (HeldKeys.releases)
- scenario: Stop a replay while Shift is down. The synthesized Shift keyup copies the Shift keydown bitmask and reports shiftKey true, so a handler updating modifier state from the event still sees Shift held after cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release events reuse keydown modifier snapshots
- confidence: sure

## Canvas-relative replay positions drift when the canvas moves during playback
- where: packages/replay/src/replay.ts:228 (replayRecording)
- scenario: Record a click after opening a docked panel, then replay in a narrower window where that panel overlays the canvas instead of shifting it. The second click keeps the initial alignment offset and lands at the wrong canvas-local point. The initial origin alone cannot express where the canvas was when that click was recorded.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: one origin sample stands for every event
- confidence: likely

## Missing recording metadata leaks through as a typed recording
- where: packages/replay/src/recordingIO.ts:163 (asRecording)
- scenario: Load an otherwise valid plain recording whose startedAt was removed or changed to a number, or whose profile is an unknown string. Deserialization succeeds with invalid fields. A caller using the same startedAt.replace filename operation as the session throws even though the returned type promises a string.
- evidence: read
- severity: low
- fix:
- size: function
- cause: final cast bypasses metadata validation
- confidence: sure

## Files read

packages/replay/src/canvas.ts
packages/replay/src/depSchemaAugmentation.ts
packages/replay/src/eventRecords.ts
packages/replay/src/icons.gen.ts
packages/replay/src/icons.table.ts
packages/replay/src/index.ts
packages/replay/src/moveSampler.ts
packages/replay/src/pointerLog.ts
packages/replay/src/recorder.ts
packages/replay/src/recording.ts
packages/replay/src/recordingIO.ts
packages/replay/src/replay.ts
packages/replay/src/session.ts

<!-- done: 12 findings, files read: 13 -->
