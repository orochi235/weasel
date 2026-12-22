## Full capture retains throttle entries for hover-only pointers
- where: packages/replay/src/moveSampler.ts:31 (keeps)
- scenario: In a long full-profile session, repeatedly move a stylus into range over the surface and back out without touching down. When the browser allocates a fresh pointer ID for each entry into range, each hover leaves a throttle-map entry until recording stops. No press or release arrives to remove it.
- evidence: read
- severity: low
- fix: packages/replay/src/pointerLog.ts, packages/replay/src/recorder.ts
- size: design
- cause: throttle entries have no hover lifecycle
- confidence: likely

## A focus loss ends live key holds but leaves them running in playback
- where: packages/replay/src/recorder.ts:128 (handleBlur)
- scenario: Hold a key that drives an interaction, switch windows, and release it in the other window. The live dispatcher's onWindowBlur in packages/routing/src/interactions/dispatcher/attachInput.ts releases all keys. The recorder only cancels pointers, so replay holds the key through subsequent recorded input until replay teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blur handling omits held keys
- confidence: sure

## A rejected field repeat forgets an earlier recorded keydown
- where: packages/replay/src/recorder.ts:137 (createInputRecorder)
- scenario: Hold a canvas-bound key, then focus a text input while keeping the key held. If an auto-repeat qualifies as a field chord and no binding takes it, deciding that repeat deletes the physical key from keysDown. Releasing in the field then drops the keyup too, so playback retains the original press until teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rejecting one event deletes the entire recorded hold
- confidence: sure

## Stopping in a count subscriber leaves a pending chord across recordings
- where: packages/replay/src/recorder.ts:150 (handleKey)
- scenario: A host subscribes to eventCount and stops after a fixed number of events. If the last event is an untaken field chord, stop runs synchronously inside add before chords.add. The returned recording includes the field chord, and the stale decision is made on later input in the next recording.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observers run before the chord is registered
- confidence: sure

## A buttonless move leaves the recorder holding a pointer the engine released
- where: packages/replay/src/pointerLog.ts:30 (move)
- scenario: Press over the surface, release outside the browser without a delivered pointerup, and return to the surface with no buttons. The engine's heldPointers tracker drops the hold on that move, but the recorder only logs a button change and keeps the pointer held. Gesture-only capture continues recording idle moves, and playback keeps the press in its held table until teardown.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: button state changes never terminate the recorded hold
- confidence: sure

## A frame recording reports its parent window's viewport
- where: packages/replay/src/recorder.ts:164 (start)
- scenario: Create the recorder from a parent window for a same-origin iframe canvas. Input listeners bind to the frame, but the recording writes the parent's innerWidth and innerHeight as its viewport, giving consumers inspecting the file the wrong dimensions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: viewport sampled from the global window
- confidence: sure

## Aborting inside preparation can strand playback
- where: packages/replay/src/replay.ts:60 (untilAborted)
- scenario: A caller's beforeFirstEvent starts an asynchronous restore and synchronously aborts the replay because the destination has closed. If the restore promise never settles, replay never resolves. The abort listener is installed after the callback returns and misses the abort.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preparation runs before an abort check and subscription
- confidence: sure

## Replacing a session attachment leaves the earlier canvas recording
- where: packages/replay/src/session.ts:74 (attach)
- scenario: Start recording on canvas A, attach the same session to B, then dispose the old attachment. The old disposer does nothing, and the recorder still listens on A while classifying input against B. Input on B is lost and A's subsequent input can be saved from B's Record action.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacing attachment identity does not retire its input listeners
- confidence: sure

## Replacing the attachment during file loading still replays into the old canvas
- where: packages/replay/src/session.ts:143 (play)
- scenario: Pick a large saved recording, then replace the attachment while deserializeRecording awaits file reading or decompression. The stale teardown does nothing and the ownership check already ran before reading. The host restores the baseline and dispatches events into the old canvas even though the new canvas owns the session. The same replacement during dispatch leaves the old replay running.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: active playback is not invalidated by replacement
- confidence: sure

## A full recording cannot reproduce hover exit
- where: packages/replay/src/recorder.ts:17 (POINTER_TYPES)
- scenario: Hover over an object to show feedback and move off the canvas. The routing dispatcher's pointerleave listener clears the hover and pointer-over key state live. Even a full recording omits that event, and replay has no hover teardown, so the feedback or pointer-over state stays active.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts, packages/replay/src/eventRecords.ts, packages/replay/src/replay.ts
- size: design
- cause: hover boundaries are absent from the event vocabulary
- confidence: sure

## Off-surface drag moves disappear when pointer capture is unavailable
- where: packages/replay/src/recorder.ts:171 (start)
- scenario: Use a surface where setPointerCapture fails and drag past its edge. The routing pointer session supports uncaptured drags through document listeners, but the recorder listens there only for release and cancel. Playback receives the endpoint without the outside trajectory, and a drag first crossing its threshold outside the surface can lose the move that started it.
- evidence: read
- severity: medium
- fix: packages/replay/src/pointerLog.ts
- size: function
- cause: document fallback covers releases only
- confidence: sure

## Deserializing an otherwise playable event can reject the package's own serialized output
- where: packages/replay/src/recordingIO.ts:31 (eventFault)
- scenario: A host assembles a typed Recording for a wheel action with a delta and no coordinates. Direct replay supports the omitted coordinates through WheelEvent defaults, and serializeRecording writes it successfully. Loading that blob rejects it for having no position. The public type also allows a key event with omitted key, which direct playback defaults and the loader rejects.
- evidence: read
- severity: low
- fix: packages/replay/src/recording.ts, packages/replay/src/replay.ts
- size: design
- cause: persistence and the typed replay API disagree on required fields
- confidence: sure

## A missing timestamp passes deserialization as a required string
- where: packages/replay/src/recordingIO.ts:163 (asRecording)
- scenario: Import a hand-edited recording that has version 1, scene null and events but leaves out startedAt. The loader returns a Recording, so a file browser can legally call startedAt.slice(0, 10) to show the date, and throws at runtime.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked required metadata cast
- confidence: sure

## A text widget's private shortcut is recorded as a canvas shortcut
- where: packages/replay/src/recorder.ts:75 (createFieldChords)
- scenario: A custom text editor handles Ctrl+Z itself and calls preventDefault to suppress native undo. The routing keyboard channel skips a prevented event that no dispatcher took, but the recorder keeps it solely because defaultPrevented is true. Replay dispatches it on the canvas, where a Ctrl+Z binding can undo a scene edit the original key left alone.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: default prevention is mistaken for dispatcher ownership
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
<!-- done: 14 findings, files read: 13 -->
