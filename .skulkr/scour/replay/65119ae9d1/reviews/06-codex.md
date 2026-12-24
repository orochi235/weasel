## Reattaching a session leaves the previous canvas recording
- where: packages/replay/src/session.ts:74 (attach)
- scenario: Attach canvas A, start recording, then attach canvas B and dispose A's attachment. A's disposer returns early while the recorder still listens on A. B's input is missed and A's input is classified against B. Replacing the attachment should tear down A's recording and abort any replay still targeting A.
- evidence: read
- severity: medium
- size: function
- cause: attachment identity replaced without disposing owned activity
- confidence: sure

## A synchronous abort during async replay preparation can leave play pending forever
- where: packages/replay/src/replay.ts:60 (untilAborted)
- scenario: A beforeFirstEvent callback starts waiting for host readiness and synchronously aborts its controller before returning that promise. The abort event has already fired when untilAborted subscribes, so replay stays pending until readiness, potentially forever. It should settle on the abort.
- evidence: read
- severity: medium
- size: line
- cause: abort listener registered after invoking preparation without checking signal again
- confidence: sure

## Window blur leaves recorded keys held through the rest of playback
- where: packages/replay/src/recorder.ts:128 (handleBlur)
- scenario: Hold a modifier or a key bound to a temporary tool, switch windows, release it in the other window, then return and continue recording. The recorded down has no matching release at the focus transition. Replay keeps the key held until a later release or end of playback, so subsequent input can run under the temporary tool. Blur should end recorded key holds as it does pointer holds.
- evidence: read
- severity: medium
- size: function
- cause: blur cleanup clears only pointer state
- confidence: sure

## An iframe recording reports the enclosing window's viewport size
- where: packages/replay/src/recorder.ts:164 (start)
- scenario: Parent code records a canvas in a same-origin 400×300 iframe while the top-level window is 1200×800. The event listeners and client coordinates belong to the frame, but the file reports 1200×800. The viewport metadata should come from the window that supplied the input.
- evidence: read
- severity: low
- size: function
- cause: viewport sampled from global window before resolving the capture document
- confidence: sure

## An ignored repeated field chord can erase a previously recorded key hold
- where: packages/replay/src/recorder.ts:136 (createFieldChords drop callback)
- scenario: Hold a shortcut on the page, move focus into a text field while it is still down, and let a chord repeat that the field keeps. Dropping that repeat deletes the physical key from keysDown even though the original recorded down remains. Releasing over the field then omits the matching up. Dropping a repeat should preserve the earlier accepted press.
- evidence: read
- severity: low
- size: function
- cause: provisional chord rollback unconditionally deletes shared key state
- confidence: sure

## Full recordings lose the primary flag on unheld pointer moves
- where: packages/replay/src/eventRecords.ts:62 (moveRecordOf)
- scenario: Start a full recording during a two-finger gesture on the surface, for example with the record shortcut, then move the second finger. Neither press was observed, and the move from the non-primary finger is saved without isPrimary. With no matching press replay infers it is primary. Such moves should preserve their own primary flag.
- evidence: read
- severity: low
- fix: packages/replay/src/recording.ts
- size: line
- cause: primary state omitted even with no recorded press to inherit
- confidence: sure

## A type-correct replayable event can fail to round-trip through recording storage
- where: packages/replay/src/recordingIO.ts:31 (eventFault)
- scenario: Construct a compact key-release event with type, target and t, or a synthetic wheel event with deltas and no position. Both satisfy RecordedEvent and replay uses DOM constructor defaults, but deserializeRecording rejects what serializeRecording writes. Either the type must require the loader's fields on each applicable variant or the loader must accept the documented defaults.
- evidence: read
- severity: low
- fix: packages/replay/src/recording.ts
- size: design
- cause: event union requirements differ between the public type, builder and loader
- confidence: sure

## A gesture that tracks uncaptured moves off the canvas loses them in replay
- where: packages/replay/src/recorder.ts:171 (start)
- scenario: Start an uncaptured drag on the recorded element, move off it within the document, then release. The document-level pointer session in packages/routing/src/interactions/pointerSession/pointerSession.ts:220 receives the move and release. The recorder hears the off-surface release but misses the move, so replay can miss the drag threshold or lose the outside part of the stroke.
- evidence: read
- severity: medium
- size: function
- cause: only release events have a document capture path for held pointers
- confidence: sure

## Stopping from an event-count subscriber can save an unresolved field chord
- where: packages/replay/src/recorder.ts:150 (handleKey)
- scenario: A subscriber stops recording when it reaches its event limit. If the event at that limit is Ctrl+C in an input with no binding taking it, add emits before the chord is registered for classification. stop returns the Ctrl+C press in the saved recording, then the unwinding handler puts its DOM event in the pending list for the already stopped recorder. The chord needs to be registered before subscribers can stop, with its disposition settled after dispatch.
- evidence: read
- severity: low
- size: function
- cause: provisional event bookkeeping occurs after synchronous notification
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

<!-- done: 9 findings, files read: 13 -->
