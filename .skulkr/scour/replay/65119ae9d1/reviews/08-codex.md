## A replacement attachment inherits a recorder still listening on the old surface
- where: packages/replay/src/session.ts:74 (attach)
- scenario: Attach A, start recording, then attach B before disposing A. A's disposer becomes a no-op, so the recorder keeps listening on A while target classification uses B. Input on B is lost and input on A contaminates the recording.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement only changes the attachment identity and surface getter
- confidence: sure

## An unclaimed repeat erases an earlier claimed key press
- where: packages/replay/src/recorder.ts:136 (createInputRecorder)
- scenario: Hold a chord in a text field whose binding claims the initial keydown but declines repeats. Settling the first unclaimed repeat deletes the physical key from keysDown. A release in the field is then dropped, leaving the accepted press held until replay finishes even if the recording continues.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rejecting a provisional keydown clears ownership of the entire physical press
- confidence: sure

## Frame recordings report the enclosing window's viewport size
- where: packages/replay/src/recorder.ts:164 (start)
- scenario: Supply a canvas from a same-origin iframe smaller than the page. The recorder hears the iframe's input and stores its frame-local origin, but records the enclosing page's viewport dimensions.
- evidence: read
- severity: low
- fix:
- size: function
- cause: viewport read uses the global window before resolving the input document
- confidence: sure

## Hovering secondary pens replay as primary pointers
- where: packages/replay/src/eventRecords.ts:64 (moveRecordOf)
- scenario: In a full recording, a secondary pen hovers after the primary pen leaves without a pen press being held. Its move omits isPrimary, and replay infers true because no other press is held.
- evidence: read
- severity: low
- fix:
- size: line
- cause: idle move encoding drops explicit primary state
- confidence: likely

## Replacing an attachment lets playback continue on the old element
- where: packages/replay/src/session.ts:74 (attach)
- scenario: Attach A and start a realtime replay, then attach B during a timed gap and dispose A. The old disposer does nothing and the loop continues dispatching to A, potentially a detached element, while B's session remains busy.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: attachment identity is checked before playback but replacement does not cancel the active replay
- confidence: sure

## Replay can hang when its preparation callback aborts synchronously
- where: packages/replay/src/replay.ts:225 (replayRecording)
- scenario: A beforeFirstEvent callback aborts its controller because the target disappeared, then returns a promise waiting for the target to mount again. untilAborted registers after abort has fired and waits for that promise instead of resolving promptly.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the abort listener is registered after invoking host preparation
- confidence: sure

## A lost key release remains held until the end of replay
- where: packages/replay/src/recorder.ts:128 (handleBlur)
- scenario: Record a Space hold that enables temporary panning, switch applications, release Space there, then return and continue editing. The recorder logs no key release at blur. A replayed Space hold spans later edits until a subsequent release or replay teardown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blur cancels pointers but leaves recorded key holds in place
- confidence: sure

## Stopping from a count subscriber skips settlement of the current field chord
- where: packages/replay/src/recorder.ts:150 (handleKey)
- scenario: An event-count subscriber stops recording at its limit on an unclaimed Ctrl+C typed in a text field. add notifies synchronously before the chord is registered as provisional. stop returns a file containing that field input, which replay can route to a canvas binding.
- evidence: read
- severity: low
- fix:
- size: function
- cause: subscribers run before provisional event bookkeeping
- confidence: sure

## Deserialization returns a required timestamp with unchecked type
- where: packages/replay/src/recordingIO.ts:163 (asRecording)
- scenario: Load a hand-edited plain JSON recording with a valid version, scene and event list but with startedAt removed. It loads successfully, then a consumer calling recording.startedAt.slice to label the file throws despite the declared string type.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked cast leaves required metadata missing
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
