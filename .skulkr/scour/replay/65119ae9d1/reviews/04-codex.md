## Gesture-only sampling records moves from pointers that never pressed
- where: packages/replay/src/recorder.ts:245 (MoveSampler.keeps)
- scenario: Hold a finger on the canvas and move an unpressed mouse over it. The recorder saves the mouse hover because a touch press exists, although gesture-only promises moves between each pointer's own down and up or cancel.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: global held-count check
- confidence: sure

## Full-profile hover loses the pointer's type and ID
- where: packages/replay/src/recorder.ts:184 (moveRecordOf)
- scenario: Hover a supported pen over the canvas without pressing while recording in full mode. The move has stylus data but lacks pointerType and pointerId, so replay emits a mouse move with ID 1 and pen-specific hover behavior never runs.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: function
- cause: move compression assumes a matching press
- confidence: sure

## Baseline validation rejects recordings the public recorder and serializer accept
- where: packages/replay/src/recordingIO.ts:25 (isSceneSnapshot)
- scenario: A host uses a numeric zoom as its view with RecordingBaseline<number>. The recorder and serializer accept the baseline, but loading the saved file rejects it before the host can restore it. The same failure occurs for a scene stored as a JSON string.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: persisted schema narrows generic baseline fields to objects
- confidence: sure

## Aborting in the progress callback still dispatches the pending event
- where: packages/replay/src/replay.ts:206 (replayRecording)
- scenario: An onEvent callback aborts at the first pointerdown. Replay dispatches the press anyway, allowing its handlers to act before the synthetic cancellation. The signal contract calls for skipping the pending event once aborted.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: abort check precedes the caller callback
- confidence: sure

## Flush replay cannot stop while waiting for a frame
- where: packages/replay/src/replay.ts:32 (rafTick)
- scenario: A flush replay holds a press and the tab is hidden before the next animation frame. Aborting the signal leaves the replay promise and press cleanup waiting for the browser to deliver a frame, potentially until the tab becomes visible again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frame wait ignores abort
- confidence: sure

## Aborting while baseline preparation is pending leaves replay pending
- where: packages/replay/src/replay.ts:183 (replayRecording)
- scenario: A beforeFirstEvent callback returns a pending promise while loading a scene. Aborting replay blocks completion until that promise settles, and replay never resolves if the load never completes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: baseline promise is awaited without cancellation
- confidence: sure

## Replay changes touch primary status when the first finger lifts
- where: packages/replay/src/replay.ts:98 (HeldPresses.isPrimary)
- scenario: Put two fingers down, lift the first and move the second. Replay marks the second finger's next move primary, although it remains non-primary in the native stream. A mouse pressed while a touch is held is also incorrectly marked non-primary because the code uses a single order for every pointer type.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: design
- cause: primary identity inferred from global current press order
- confidence: sure

## Ordinary pointer moves report the left button as newly changed
- where: packages/replay/src/replay.ts:72 (buildPointerEvent)
- scenario: Move a mouse without changing a button, such as while dragging with the right button. Native pointermove reports button -1, but the recorder omits it and replay sets button to 0. A handler inspecting which button changed sees a left-button transition alongside the held right button.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: press default applied to moves
- confidence: sure

## Realtime playback skips the recorded wait before the first input
- where: packages/replay/src/replay.ts:198 (replayRecording)
- scenario: Start recording and wait two seconds before the first press. Realtime dispatches the press immediately after baseline preparation even though its timestamp is measured from recording start. A host with baseline-triggered animation receives the input at a different point in the animation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: realtime pacing skips the first timestamp
- confidence: sure

## A rejecting file picker bypasses the session's play error handler
- where: packages/replay/src/session.ts:110 (play)
- scenario: A host implements pick with a browser file picker that rejects on cancellation or permission failure. The promise rejects outside the try block, so host.failed never receives the play error and the canvas action's fire-and-forget invoker produces an unhandled rejection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picker awaited outside error handling
- confidence: sure

## Playback can start from an earlier attachment's pending picker
- where: packages/replay/src/session.ts:111 (play)
- scenario: Open a picker, tear down the session and reattach it to the same canvas element, then resolve the old picker. Element equality passes and replay restores the old file into the new attachment even though the originating attachment ended.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: element equality substituted for attachment identity
- confidence: sure

## Lowercase shortcuts can record their own stop key
- where: packages/replay/src/session.ts:60 (createRecordingSession)
- scenario: Set recordKey to "f9" and press F9 to stop recording. The canvas binding matches case-insensitively, but the recorder's document capture listener compares the exact string "F9" and keeps the keydown before the action stops it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shortcut binding and record filter use different key matching
- confidence: sure

## Methods on the recording host lose their receiver during baseline capture
- where: packages/replay/src/session.ts:83 (toggle)
- scenario: Pass a class instance whose snapshot method reads this.scene. The session passes a bare host.snapshot, and the recorder calls it as a method of its start options object. Baseline capture reads the wrong receiver and can fail even though restore, profile and the other host methods receive the host.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: host method passed unbound
- confidence: sure

## A release outside an uncaptured surface never reaches the recording
- where: packages/replay/src/recorder.ts:371 (createInputRecorder.start)
- scenario: In a host whose drag uses document-level listeners without pointer capture, press on the attached surface and release over a sibling. The live drag commits, but the recording lacks that pointerup and replay cancels the drag at EOF. The recorder also keeps sampling subsequent idle movement of that pointer as held.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tracked releases are only observed on the surface
- confidence: sure

## Window blur can leave a live-canceled gesture held in replay
- where: packages/replay/src/recorder.ts:371 (createInputRecorder.start)
- scenario: During a canvas drag, switch windows and release the pointer there before returning to continue the recording. The kit's pointer session cancels on blur, but the recorder observes no terminal event. Replay can continue the old drag on later moves or leave it active until EOF.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live cancellation on blur is absent from the input stream
- confidence: sure

## Releasing a recorded held key in a text field drops its keyup
- where: packages/replay/src/recorder.ts:351 (handleKey)
- scenario: Press a canvas hold-to-pan key, move focus to a text field, then release the key before continuing. The live dispatcher releases the key on window keyup, but the recorder drops it because the new target is editable. Replay keeps the temporary pan action held into the next gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: key release is filtered by current focus rather than recorded press ownership
- confidence: sure

## Canvas shortcuts enabled in text fields are omitted from input recordings
- where: packages/replay/src/recorder.ts:142 (ownedByFocus)
- scenario: Focus a text field and invoke a canvas binding that declares inFields using Ctrl or Cmd. The dispatcher explicitly allows such chords, but the recorder rejects every keydown whose target is editable, so that canvas action disappears from the recording.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus filter does not account for routed field shortcuts
- confidence: sure

## Missing keyboard fields pass recording validation and lose the keystroke
- where: packages/replay/src/recordingIO.ts:18 (isRecordedEvent)
- scenario: Load a version 1 recording with a keydown entry whose key field was removed, retaining its type, time and target. The deserializer accepts it as a Recording and replay dispatches an empty key and code, silently skipping the shortcut instead of identifying the invalid event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validation checks only event kind and timestamp
- confidence: sure

## Repeated Play calls can open multiple file pickers
- where: packages/replay/src/session.ts:110 (play)
- scenario: Click Play twice while an asynchronous host picker is open. Both calls invoke host.pick because replay remains null until a file returns. A later picker can display an unwanted second UI or start a second playback if the first replay has already finished.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending picker is outside the session state
- confidence: sure

## An old attachment's teardown can detach the current surface
- where: packages/replay/src/session.ts:66 (attach)
- scenario: Attach a session to canvas A, then attach it to canvas B before A unmounts. A's teardown stops whatever recording or playback is current and clears B's surface. B's actions then silently stop working.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown has no attachment ownership check
- confidence: sure

## Stopped recorders retain per-pointer throttle entries
- where: packages/replay/src/recorder.ts:380 (stop)
- scenario: Use a long-running session on a device that assigns fresh pointer IDs to touch contacts. After stopping and disposing of the returned recording, the retained recorder still holds all sampled IDs and timestamps until its next start. Terminal pointer events remove held presses without removing the corresponding throttle entries.
- evidence: read
- severity: low
- fix:
- size: function
- cause: throttle map is only cleared on start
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
