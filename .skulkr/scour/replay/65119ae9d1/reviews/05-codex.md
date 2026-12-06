## Gesture-only sampling lets unrelated pointers into a gesture
- where: packages/replay/src/recorder.ts:245 (MoveSampler.keeps)
- scenario: Hold a finger on a touchscreen while moving a connected mouse without pressing it. The mouse moves are recorded because the touch press makes `held.size` nonzero. The documented profile keeps moves only between each pointer's own down and matching up or cancel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: global held-pointer check
- confidence: sure

## The move throttle retains released pointer IDs
- where: packages/replay/src/recorder.ts:273 (MoveSampler.track)
- scenario: In a long touchscreen session on a browser that assigns fresh IDs to contacts, each contact that moves leaves a timestamp after pointerup or pointercancel. The timestamps accumulate and remain retained even after stop until the next start.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing throttle eviction
- confidence: sure

## A saved recording can reject its own baseline on load
- where: packages/replay/src/recordingIO.ts:25 (isSceneSnapshot)
- scenario: A host uses a numeric camera position as its `TView`, or stores a scene as a JSON array. The public baseline type accepts those values and serialization writes them, but deserialization rejects the resulting recording before the host can restore it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: host-independent loader imposes object-only shapes
- confidence: sure

## The loader accepts event fields that make replay throw
- where: packages/replay/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: A partially corrupted or hand-edited file has a pointer move with `clientX: "bad"`. The loader reports success because type and time are valid. When replay reaches the event, the PointerEvent constructor rejects the non-finite coordinate, potentially after the baseline and earlier events have already changed the scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event validation checks only discriminant and time
- confidence: sure

## An abort from the progress callback still dispatches the current input
- where: packages/replay/src/replay.ts:207 (replayRecording)
- scenario: An `onEvent` callback aborts when it sees the next pointer move. Replay checks the signal before calling the callback and then fires the move anyway. The existing abort test in replay.test.ts expects the move to be skipped and only cleanup events to follow.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing abort check after callback
- confidence: sure

## Aborting flush replay leaves it waiting on a frame
- where: packages/replay/src/replay.ts:202 (replayRecording)
- scenario: Start a flush replay, background the tab while the second input waits for its animation frame, and abort. Replay cannot reach its cleanup or resolve until a frame fires, so a held gesture can stay active while frames are suspended.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame wait ignores the abort signal
- confidence: sure

## Primary pointer status changes during replay of an ordinary two-finger gesture
- where: packages/replay/src/replay.ts:97 (HeldPresses.isPrimary)
- scenario: Put two fingers down, lift the first, then move the second. The browser keeps the second contact non-primary for that gesture. Replay promotes it once it becomes the first held entry, so a handler that accepts only primary touches sees a move it would normally ignore. Concurrent devices of different types also each have their own primary pointer.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: design
- cause: primary status inferred from global held order
- confidence: sure

## File picker failures escape the session's play error handler
- where: packages/replay/src/session.ts:110 (createRecordingSession.play)
- scenario: A host's asynchronous picker rejects, for example because its file service fails. The rejection bypasses `host.failed`; invocation via the canvas Play action discards the rejected promise.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picker awaited before error boundary
- confidence: sure

## A pending pick can replay into a newer attachment of the same element
- where: packages/replay/src/session.ts:111 (createRecordingSession.play)
- scenario: Start Play with a pending picker, tear down the attachment, then attach the same canvas element again, such as when replacing a contribution without replacing its DOM node. The old choice passes the element-identity check and can restore its baseline into the new attachment despite teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attachment identity reduced to element identity
- confidence: sure

## The record shortcut filter disagrees with the registered binding
- where: packages/replay/src/session.ts:60 (createRecordingSession)
- scenario: Configure `recordKey: 'R'` and stop recording with the unmodified key that produces `e.key === 'r'`. The binding matches case-insensitively, but capture already stored the stopping key because the filter used exact equality. Playing the saved file can invoke the Record binding again when replayed outside a session. In the other direction, with `recordKey: 'r'`, Ctrl+R is omitted even though the unmodified Record binding cannot take it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shortcut filter uses raw equality without modifier matching
- confidence: sure

## Full-profile pen hover replays as mouse movement
- where: packages/replay/src/recorder.ts:184 (moveRecordOf)
- scenario: Hover a pen before its first press. The recording has pen pressure and tilt but omits type and ID, so the event replays as mouse pointer 1. If another pointer is held and the hovering pointer shares no press, the move can also lose its native pointer type and takes the replay defaults. Moves without a matching press need to retain their own identity.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: move compression assumes an available matching press
- confidence: sure

## An ordinary move replays as a primary button change
- where: packages/replay/src/replay.ts:72 (buildPointerEvent)
- scenario: Move a mouse while holding the left button without changing buttons. The native move reports `button === -1`, but the recorder omits the field and replay supplies zero. A listener that distinguishes button transitions from movement sees a left-button transition.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: line
- cause: omitted move button defaults to zero
- confidence: sure

## Events-only recordings retain chord pointer moves
- where: packages/replay/src/recorder.ts:338 (createInputRecorder)
- scenario: Start an events-only recording, hold the left mouse button and press the right button. The browser emits a pointermove for the button-state change and the recorder saves it despite the documented no-pointermove guarantee.
- evidence: read
- severity: low
- fix: packages/replay/README.md
- size: line
- cause: chord exception bypasses the profile gate and is absent from public documentation
- confidence: sure

## A surface recording loses uncaptured drag events outside the element
- where: packages/replay/src/recorder.ts:371 (createInputRecorder.start)
- scenario: Record a canvas whose drag tracks moves and releases on its document without pointer capture. Start the drag on the canvas, leave the element, and release over a sibling. The live handler finishes the drag, but replay lacks the outside moves and release and cancels the drag at the end.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: surface-only listeners for the full lifetime of a press
- confidence: sure

## Window blur cancels live gestures but leaves the recording's gesture open
- where: packages/replay/src/recorder.ts:371 (createInputRecorder.start)
- scenario: During a live drag, switch applications and release the pointer elsewhere, then return. Routing's pointer session cancels on window blur. Replay never sees that cancellation because the recorder has no blur handling, and later input plays before the old press is canceled or superseded.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: recording has no event for focus-loss cancellation
- confidence: sure

## The recorder drops shortcuts explicitly allowed in text fields
- where: packages/replay/src/recorder.ts:142 (ownedByFocus)
- scenario: With an input focused, trigger a Ctrl/Cmd shortcut registered with `inFields`. The dispatcher allows that binding through its text-field guard, but recording drops the key before it can be saved. Playing the recording omits the action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorder treats all editable-target keys as typing
- confidence: sure

## Changing focus can remove the release of an already recorded key
- where: packages/replay/src/recorder.ts:351 (createInputRecorder)
- scenario: Press a key that starts a held action, focus a text input while keeping the key down, and then release it. The dispatcher processes the release ahead of the focused widget, but capture discards it as editable input. During replay the action remains held into later events or until final cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyup focus filter ignores captured keydown
- confidence: sure

## Replay loses AltGraph and changes how keyboard bindings route
- where: packages/replay/src/recorder.ts:212 (keyRecordOf)
- scenario: On a layout where AltGr+E types € and reports Ctrl+Alt plus AltGraph, the dispatcher can offer the typed character to an unmodified key binding. The recording saves Ctrl+Alt without AltGraph, so the replay keyboard event cannot take that path.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: keyboard encoding omits the AltGraph state
- confidence: sure

## Realtime replay accumulates event handler time into its schedule
- where: packages/replay/src/replay.ts:200 (replayRecording)
- scenario: Replay inputs recorded 40 ms apart with a synchronous handler that spends 25 ms per event. Each next input waits the full 40 ms after the previous handler finishes, producing gaps of at least 65 ms and growing drift over the recording.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative sleeps ignore elapsed dispatch time
- confidence: sure

## A host method loses its receiver when a session takes its snapshot
- where: packages/replay/src/session.ts:83 (createRecordingSession.toggle)
- scenario: Implement `snapshot()` as a normal method that reads `this.scene`. The host satisfies the public interface, but passing `host.snapshot` into the recorder means it runs as a method of the recorder's options object. Recording starts with the wrong baseline or fails when the method dereferences its state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbound host callback
- confidence: sure

## A stale teardown can detach the current surface
- where: packages/replay/src/session.ts:66 (createRecordingSession.attach)
- scenario: Attach to one canvas, attach the same session to a replacement, then call the first attachment's teardown. The teardown clears the replacement and can stop a recording or replay that began there. Its scope should be the attachment that returned it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale teardown mutates the session's current attachment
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

<!-- done: 21 findings, files read: 9 -->
