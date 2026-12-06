## Save produces files that the same package cannot load for typed host baselines
- where: packages/replay/src/recordingIO.ts:25 (isSceneSnapshot)
- scenario: A RecordingHost<number> stores its zoom as view: 2 in a version 2 baseline, or a host stores a string as its JSON-safe scene. Serialization succeeds, but deserialization rejects the file before the host can restore it. The public baseline allows those values.
- evidence: read
- severity: medium
- fix: packages/replay/src/recordingIO.ts
- size: function
- cause: object-only validation of host-owned values
- confidence: sure

## A rejected picker bypasses the session's playback error handler
- where: packages/replay/src/session.ts:110 (play)
- scenario: A host's async file picker rejects with a file access error. play() rejects without calling host.failed, and the canvas Play action discards the promise, leaving an unhandled rejection.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: function
- cause: picker awaited outside the try block
- confidence: sure

## Snapshot methods lose their host receiver
- where: packages/replay/src/session.ts:83 (toggle)
- scenario: A class implementing RecordingHost uses this.scene in snapshot(). Record fails because the method is passed to the recorder and called as a property of the recorder's start options. It should execute with the host as its receiver, like restore and profile.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: line
- cause: unbound host method
- confidence: sure

## Flush replay stays pending after abort while animation frames are suspended
- where: packages/replay/src/replay.ts:202 (replayRecording)
- scenario: A flush replay waits for its next frame when the tab goes into the background. Aborting leaves the promise and input cleanup pending until a frame is delivered. The signal contract says it cuts short a wait in progress.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: frame wait ignores abort
- confidence: sure

## A progress callback can abort and still have its event dispatched
- where: packages/replay/src/replay.ts:206 (replayRecording)
- scenario: onEvent aborts at index 3 to stop before applying that input. Replay dispatches event 3 because it checks the signal before running the callback only.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: line
- cause: cancellation check precedes user callback
- confidence: sure

## Gesture-only sampling keeps moves from pointers with no matching press
- where: packages/replay/src/recorder.ts:245 (MoveSampler.keeps)
- scenario: While a finger is held on a touchscreen laptop, hover the mouse across the surface. The default profile records the mouse moves because some pointer is held, though the profile limits moves to the interval between that pointer's own down and matching up or cancel.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: line
- cause: global held check instead of per-pointer membership
- confidence: sure

## Hover moves lose pen identity and become mouse input
- where: packages/replay/src/recorder.ts:184 (moveRecordOf)
- scenario: In full mode, hover a stylus with no button held. The recorded move has pen pressure and tilt but no pointerType or pointerId. Replay has no matching press and constructs mouse pointer 1, so a pen-only hover handler ignores it.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/replay.ts
- size: function
- cause: move encoding assumes a press supplies pointer metadata
- confidence: sure

## Per-pointer throttle entries survive completed touch gestures
- where: packages/replay/src/recorder.ts:273 (MoveSampler.track)
- scenario: A long-running recording on a device supplying new pointer IDs for new contacts accumulates one timestamp per moved contact after those contacts go up or cancel. stop() also leaves the map populated until another start.
- evidence: read
- severity: low
- fix: packages/replay/src/recorder.ts
- size: function
- cause: throttle state has no release or stop cleanup
- confidence: sure

## Ordinary pointer moves replay as primary-button transitions
- where: packages/replay/src/replay.ts:72 (buildPointerEvent)
- scenario: Move during a mouse drag with no button transition. The original pointermove reports button -1, but the recorder omits it and replay sets button to 0, which signals a primary-button transition to a listener using button to detect those transitions.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: line
- cause: button default shared between press and move
- confidence: sure

## Replay promotes a secondary touch after the primary lifts
- where: packages/replay/src/replay.ts:97 (HeldPresses.isPrimary)
- scenario: Put two fingers down, lift the first, then move the second. Its native isPrimary remains false for the touch sequence, but replay promotes it and can activate handlers that accept only the primary pointer. Simultaneous pointer types also share one primary slot even though native primary status is per type.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/replay.ts
- size: design
- cause: primary status inferred from current global press order
- confidence: sure

## Realtime replay skips the recorded delay before the first event
- where: packages/replay/src/replay.ts:198 (replayRecording)
- scenario: Start recording, wait one second, then click. The first event has t near 1000, but realtime replay clicks immediately after restoring the baseline. Any app state that settles during that recorded second has no time to do so.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: line
- cause: pacing starts only at the second event
- confidence: sure

## The recording shortcut can leak into the recording through case-insensitive matching
- where: packages/replay/src/session.ts:60 (createRecordingSession)
- scenario: Configure recordKey as 'f9'. Gesture matching lowercases both sides, so browser key 'F9' runs the shortcut. The recorder's exact equality check misses that same key on stop and saves the stopping keydown. Playing the file can then invoke a Record shortcut in another session where Record is enabled.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: line
- cause: skip predicate and binding disagree on key equality
- confidence: sure

## Holding the recording shortcut repeatedly starts and stops recordings
- where: packages/replay/src/canvas.ts:45 (createRecordAction)
- scenario: Hold F9 past the keyboard repeat delay. The immediate key binding runs on repeated keydown and calls toggle every time, saving short recordings and potentially leaving the session recording after the key is released. The routing keyboard channel deliberately allows autorepeat for immediate key actions.
- evidence: read
- severity: medium
- fix: packages/replay/src/canvas.ts
- size: function
- cause: toggle action ignores key repeat
- confidence: sure

## Play can open multiple pickers while the first request is pending
- where: packages/replay/src/session.ts:110 (play)
- scenario: Invoke play twice before the first asynchronous host picker resolves. Both calls reach host.pick; whichever chooses first can replay, and the other choice can be discarded or replayed later depending on when it resolves. One session should have at most one pending selection.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts, packages/replay/src/canvas.ts
- size: function
- cause: playback is marked busy only after file selection
- confidence: sure

## A pending pick can survive detach and play on a new attachment
- where: packages/replay/src/session.ts:111 (play)
- scenario: Begin picking a file, detach the session, then attach it again to the same DOM element before choosing. The old request restores its baseline and dispatches input because the check compares the element alone. The detached attachment's request should expire.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: function
- cause: element identity used in place of attachment lifetime
- confidence: sure

## An older attachment's teardown can stop and detach a newer one
- where: packages/replay/src/session.ts:66 (attach)
- scenario: Attach to canvas A, then attach to B before running A's teardown. Start a recording on B and run A's disposer. It drops B's recording and clears the current surface, even though it was returned for A's attachment.
- evidence: read
- severity: low
- fix: packages/replay/src/session.ts
- size: function
- cause: teardown has no attachment ownership check
- confidence: sure

## AltGr keystrokes replay as Ctrl+Alt shortcuts
- where: packages/replay/src/replay.ts:146 (buildKeyboardEvent)
- scenario: Record an AltGr keystroke that types a symbol, such as AltGr+Q typing @ on a German keyboard. Replay retains Ctrl and Alt but drops the AltGraph modifier state. The routing keyboard channel checks getModifierState('AltGraph') to offer the character's unmodified binding, so replay can miss that binding.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/replay.ts
- size: design
- cause: keyboard encoding omits AltGraph
- confidence: sure

## A held shortcut can lose its recorded release when focus moves into a field
- where: packages/replay/src/recorder.ts:351 (createInputRecorder, handleKey)
- scenario: Press a held shortcut on the canvas, focus a field with the mouse while still holding it, and then release the key. Routing handles keyup even in the field, but the recorder drops it under the focus filter. Replay keeps the shortcut engaged through later input until teardown.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: function
- cause: release filtering ignores whether the corresponding press was recorded
- confidence: sure

## A release outside an uncaptured surface leaves the recorder tracking a stale drag
- where: packages/replay/src/recorder.ts:371 (createInputRecorder, start)
- scenario: Use the recorder on an ordinary element with no mouse pointer capture. Press inside, leave and release outside, then hover back over it. The recorder never sees the release and records the hover as part of the previous gesture. Replay injects the original pressed buttons into those moves.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: design
- cause: press lifetime tied to surface-local delivery
- confidence: sure

## Replay can remain pending indefinitely after abort during baseline preparation
- where: packages/replay/src/replay.ts:183 (replayRecording)
- scenario: Supply an async beforeFirstEvent that waits for a host render or other resource, then abort before it resolves. The replay promise waits for that callback indefinitely if the render or resource never arrives, despite the documented abort behavior.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: baseline preparation awaited without cancellation
- confidence: sure

## Invalid event fields can silently turn a damaged recording into different input
- where: packages/replay/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: Open a hand-edited recording with a wheel event whose deltaY is 'down' and whose target is 'documnt'. It passes file validation, silently gets routed to the canvas, and its invalid delta becomes NaN in the native event. Loading should reject the invalid event with its index.
- evidence: read
- severity: medium
- fix: packages/replay/src/recordingIO.ts
- size: function
- cause: event validation checks only type and timestamp
- confidence: sure

## Legacy key releases with a case change trigger an extra synthetic keyup
- where: packages/replay/src/replay.ts:121 (HeldKeys.track)
- scenario: Replay a recording without physical codes in which o goes down, Shift is pressed, and O goes up. The release fails to remove the lowercase map entry, so replay sends an additional keyup for o in teardown. Routing already case-folds its fallback physical key.
- evidence: read
- severity: low
- fix: packages/replay/src/replay.ts
- size: line
- cause: case-sensitive fallback physical key
- confidence: sure

## Realtime playback accumulates event handler time into the recording's schedule
- where: packages/replay/src/replay.ts:200 (replayRecording)
- scenario: Replay an event every 20 ms into a host whose synchronous handlers each take 10 ms. Each next 20 ms wait begins only after dispatch returns, so the successive dispatches are about 30 ms apart and drift further from the original schedule with each event.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: relative waits ignore elapsed dispatch time
- confidence: sure

## Files read

packages/replay/src/canvas.ts
packages/replay/src/depSchemaAugmentation.ts
packages/replay/src/icons.gen.ts
packages/replay/src/icons.table.ts
packages/replay/src/index.ts
packages/replay/src/recorder.ts
packages/replay/src/recordingIO.ts
packages/replay/src/replay.ts
packages/replay/src/session.ts

<!-- done: 23 findings, files read: 9 -->
