## Gesture-only recording keeps moves from unrelated pointers
- where: packages/replay/src/recorder.ts:245 (MoveSampler.keeps)
- scenario: Hold a touch or pen on the surface and move the mouse over it. The default profile records the mouse's idle motion during the other pointer's gesture. It should keep only moves from the pointer with an outstanding press.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: global held-count test in a per-pointer sampler
- confidence: sure

## The recording reader rejects baselines the writer accepts
- where: packages/replay/src/recordingIO.ts:25 (isSceneSnapshot)
- scenario: A host stores its view as a numeric zoom or its scene as an array of nodes. Both satisfy the public baseline types and serialize successfully, but reopening the resulting file fails before the host can restore it. JSON-compatible host payloads should round-trip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: object-only validation for host-defined payloads
- confidence: sure

## Full-profile hover loses the original pointer identity
- where: packages/replay/src/recorder.ts:184 (moveRecordOf)
- scenario: Hover a pen over the surface before its first press. The recorded move includes pen pressure and tilt but drops the pointer type and id, so replay dispatches mouse pointer 1 and pen-specific hover handlers do not run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: move compression assumes every pointer has a recorded press
- confidence: sure

## Surface-scoped recording drops releases outside the surface
- where: packages/replay/src/recorder.ts:370 (createInputRecorder)
- scenario: In a plain canvas host without pointer capture, press on the canvas, drag onto a sibling, then release there. The recorder misses the final segment and release even if the host tracks both on document. Replay cancels the incomplete drag instead of committing it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active-pointer continuation listeners confined to the starting surface
- confidence: sure

## Chord transitions bypass the events-only profile
- where: packages/replay/src/recorder.ts:338 (createInputRecorder)
- scenario: Record with events-only, hold the left mouse button and press the right button without releasing the left. The browser reports the second press as pointermove and the recorder includes it, although the public profile promises zero pointermove events.
- evidence: read
- severity: low
- fix:
- size: line
- cause: button-change fast path bypasses profile filtering
- confidence: sure

## Full-profile sampling retains inactive pointer IDs
- where: packages/replay/src/recorder.ts:273 (MoveSampler.track)
- scenario: Record a long multitouch session on a browser that assigns a new pointer ID to each contact. Each contact that moves adds a throttle entry that survives release and even stop until the next start. Released contacts should not accumulate sampler entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: throttle history survives pointer release and stop
- confidence: sure

## Flush replay stays pending after abort while frames are suspended
- where: packages/replay/src/replay.ts:202 (replayRecording)
- scenario: After the first event in flush mode, suspend frames by hiding the tab and abort while the next frame is pending. The replay promise and held-input cleanup remain blocked until a frame runs, contrary to the abort contract.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame wait ignores the abort signal
- confidence: sure

## Aborting in the progress callback still dispatches the current event
- where: packages/replay/src/replay.ts:206 (replayRecording)
- scenario: Abort from onEvent before an upcoming pointerup to cancel a drag. Replay still dispatches the pointerup and commits it, and cleanup has no press left to cancel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: abort check precedes a user callback
- confidence: sure

## Replayed pointer moves advertise a left-button transition
- where: packages/replay/src/replay.ts:72 (buildPointerEvent)
- scenario: Move a mouse normally during a left-button drag. A native PointerEvent reports button -1 when no button changes. The compact recording omits button and replay substitutes 0, so consumers looking for a button transition get a different answer from live input.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: press-only button default applied to moves
- confidence: sure

## Replay changes primary-pointer status across contacts
- where: packages/replay/src/replay.ts:97 (HeldPresses.isPrimary)
- scenario: Put two fingers down, lift the first and continue moving the second. The remaining touch stays non-primary in live input, but replay promotes it and can activate handlers that only follow the primary touch. The same map also marks a mouse press non-primary while a touch is held, despite primary status being tracked per pointer type.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: design
- cause: primary status inferred from the current global press order
- confidence: sure

## Picker failures escape the session's playback error handler
- where: packages/replay/src/session.ts:110 (createRecordingSession)
- scenario: A host's picker rejects when it cannot open a file dialog. Play rejects without calling host.failed, and the canvas action discards the promise, leaving an unhandled rejection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: asynchronous file selection outside the playback try block
- confidence: sure

## Repeated Play requests can launch overlapping pickers
- where: packages/replay/src/session.ts:110 (createRecordingSession)
- scenario: Call Play twice while the first host picker is still pending. Both calls invoke host.pick, and the second result can start a replay after the first replay finishes. An outstanding selection should not create a queued replay or a duplicate picker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no in-flight state during file selection
- confidence: sure

## An old attachment can tear down a newer session surface
- where: packages/replay/src/session.ts:64 (createRecordingSession)
- scenario: Attach to A, attach to B during a surface handoff, start recording on B, then dispose A. A's cleanup stops B's recording and clears B's binding. Each returned cleanup should only tear down its own attachment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup mutates shared state without attachment ownership
- confidence: sure

## The recorder's stop-key filter disagrees with the action matcher
- where: packages/replay/src/session.ts:60 (createRecordingSession)
- scenario: Configure recordKey as uppercase R and press unmodified r to stop. The routing matcher ignores case, but the capture filter records r as a final keydown before the action stops recording. The file now contains a control input that the session promises to omit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: case-sensitive exclusion paired with case-insensitive key binding
- confidence: sure

## A drag cancelled with Escape can replay as a commit
- where: packages/replay/src/recorder.ts:373 (createInputRecorder)
- scenario: Start a kit drag, press Escape, then release the mouse on the canvas. The pointer session handles Escape in window capture and stops propagation before the document recorder hears it. Replay gets the press, moves and release but misses Escape, so the same drag can commit.
- evidence: read
- severity: high
- fix:
- size: function
- cause: keyboard listener sits below the drag cancellation listener
- confidence: sure

## Focus filtering drops the release of an already recorded key
- where: packages/replay/src/recorder.ts:351 (createInputRecorder)
- scenario: Press a held shortcut on the canvas, focus a text field, release the key, then return to the canvas and keep working. Live routing releases the held gesture on keyup regardless of focus, but the recorder omits the release, making it stay held into subsequent replayed input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent focus filtering of each half of a key press
- confidence: sure

## Recording omits shortcuts that are enabled inside text fields
- where: packages/replay/src/recorder.ts:142 (ownedByFocus)
- scenario: Give a canvas shortcut an inFields binding and invoke it with a function key while a text input is focused. The dispatcher accepts that binding, but the recorder discards the key solely because the input is editable, so replay omits the action.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: focus heuristic does not reflect the dispatcher's field-binding decision
- confidence: sure

## Holding the recording shortcut toggles recording on key repeat
- where: packages/replay/src/canvas.ts:45 (createRecordAction)
- scenario: Hold the configured recording key long enough for keyboard autorepeat. The non-held immediate binding keeps dispatching and the invoker toggles again, ending and saving a recording that the user intended to leave running.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: toggle action does not ignore repeated keydown
- confidence: sure

## A pending selection can replay after its attachment was torn down
- where: packages/replay/src/session.ts:111 (createRecordingSession)
- scenario: Open the picker, detach the session, and reattach it to the same DOM element before choosing the file. The stale selection passes the element equality check and can restore an old baseline over the new attachment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element equality substituted for attachment identity
- confidence: sure

## Passing the snapshot method unbound breaks stateful hosts
- where: packages/replay/src/session.ts:83 (createRecordingSession)
- scenario: Supply a host object whose snapshot method uses this to read its scene. Recording invokes that method as a member of the recorder's options object, so it gets the wrong receiver and can fail to start.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: host method passed without preserving its receiver
- confidence: sure

## A recording on an iframe canvas misses that document's keys
- where: packages/replay/src/recorder.ts:373 (createInputRecorder)
- scenario: In a same-origin iframe, attach a canvas from the parent application and press a shortcut in the frame. The recorder registers key listeners in the parent document, which never receives the frame's key events. Document-targeted replay likewise dispatches in the parent instead of the canvas's document.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: ambient document used for a surface owned by another document
- confidence: sure

## The recording reader accepts events with missing routing data
- where: packages/replay/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: Import a file with a keydown, a finite time and a key but no target. The reader returns a typed Recording and replay silently sends the key to the canvas. A file missing its required target should be rejected or upgraded explicitly before replay.
- evidence: read
- severity: low
- fix:
- size: function
- cause: event validation only checks type and time
- confidence: sure

## A drag cancelled by window blur can replay as a commit
- where: packages/replay/src/recorder.ts:369 (createInputRecorder)
- scenario: Start a drag, switch focus to another window, return and release on the canvas. The live pointer session cancels on blur. The recorder has no blur listener or cancellation record, so replay retains the press and can commit it on the later release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recorded stream has no boundary for focus-loss cancellation
- confidence: sure

## Replay treats AltGr text input as a Ctrl+Alt shortcut
- where: packages/replay/src/recorder.ts:212 (keyRecordOf)
- scenario: On a layout reporting AltGr printable input with both Ctrl and Alt, type a character on the canvas with a plain-character binding. Live routing can fall back to that binding because getModifierState reports AltGraph. Replay retains the two flags and character but loses AltGraph, so the binding is skipped if no Ctrl+Alt binding matches.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: key records discard the AltGraph modifier state
- confidence: sure

## Abort cannot settle replay while the preparation hook is pending
- where: packages/replay/src/replay.ts:183 (replayRecording)
- scenario: Supply an asynchronous beforeFirstEvent that waits for scene assets, then abort before it settles. The replay promise stays pending for the entire asset wait and never settles if that wait hangs, despite the documented abort behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preparation promise is awaited without an abort path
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

<!-- done: 25 findings, files read: 9 -->
