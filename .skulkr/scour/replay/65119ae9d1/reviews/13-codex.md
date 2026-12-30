## Replay loses key bindings scoped to the pointer being over the canvas
- where: packages/replay/src/recording.ts:100 (POINTER_TYPES)
- scenario: Enter the canvas and press an over-scoped key during a default gesture-only recording without pressing the pointer. The dispatcher sets pointer-over on pointerenter, but the recording keeps neither that event nor the idle moves. Replay on a canvas with the pointer outside never establishes the reach the binding needs.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/pointerLog.ts, packages/replay/src/replay.ts
- size: design
- cause: omitted pointer entry events
- confidence: sure

## An outside pointerup can end a replayed mouse drag
- where: packages/replay/src/liveInput.ts:57 (holdLiveInput)
- scenario: While replay holds the mouse down, press and release that same physical mouse over adjacent page chrome. The window blocks its moves by pointer ID but lets the pointerup reach the document release listener, which ends the replayed gesture before its recorded release.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: off-canvas held-pointer filtering covers only moves
- confidence: sure

## Modal keystrokes can become canvas shortcuts during playback
- where: packages/replay/src/liveInput.ts:6 (ownerOf)
- scenario: During a low-level recording, focus a dialog outside the canvas and press a key on its noneditable body or a non-activating key on a button. The keyboard dispatcher rejects it via inModalOver, but ownerOf classifies it as page input. The saved event is replayed on the canvas without that dialog focus and can run a canvas binding.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: keyboard ownership omits the dispatcher modal check
- confidence: sure

## A paste canceled by unrelated page code is saved as canvas input
- where: packages/replay/src/recorder.ts:153 (decidePastes)
- scenario: Paste on a noneditable page widget that handles paste and calls preventDefault. The recorder sees it first at window capture. The canvas paste channel later declines the already-prevented event, but the recorder retains its clipboard contents and replay can feed them to canvas ingestion.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: function
- cause: default prevention used as a dispatch ownership marker
- confidence: sure

## Stopping from the recorder subscriber saves an undecided paste
- where: packages/replay/src/recorder.ts:200 (handlePaste)
- scenario: An event-count subscriber stops after reaching its recording limit on a paste the canvas has no binding for. add emits before the paste is queued for validation, so stop returns the paste with its clipboard contents even though the dispatcher never takes it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: paste registration follows subscriber notification
- confidence: sure

## Stopping from the recorder subscriber can overwrite a recording restarted during stop
- where: packages/replay/src/recorder.ts:245 (stop)
- scenario: A subscriber restarts recording whenever isRecording becomes false. Stop clears unlisten, then rejecting an unclaimed paste fires changed before stop has saved the old state. The subscriber's start replaces events and baseline, and the outer stop returns or clears the replacement state while its listeners remain attached.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: pending paste settlement emits during teardown
- confidence: sure

## Field chords replay under a different binding scope
- where: packages/replay/src/replay.ts:90 (pickTarget)
- scenario: An input field's Ctrl+K is handled by a binding declaring inFields. The recorder keeps it, but reduces the field target to other. Replaying it from the canvas gives the dispatcher field=false, so a higher-ranked canvas-only Ctrl+K binding can run instead, or an open keymap can consume it.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/recording.ts, packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: recorded key loses its field reach
- confidence: sure

## Overlapping replays swallow each other's keys and pastes
- where: packages/replay/src/replay.ts:318 (replayRecording)
- scenario: Start overlapping replays on two different canvases in one window. Each installs its own capture filter and only lets its own synchronous dispatch through. The other replay's filter stops a canvas-targeted key or paste on the window even though each play loop advances as if it dispatched successfully.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: design
- cause: per-replay bypass with window-wide filtering
- confidence: sure

## Flush can turn a short pen press into a long press
- where: packages/replay/src/replay.ts:364 (play)
- scenario: Tap or begin a drag after 350 ms of pen samples within the drag threshold, captured at roughly 120 Hz with throttleMs set to 0. At 60 Hz the per-event frame waits stretch the stationary part past the recognizer's 500 ms wall-clock timer. The replay fires a long press that the original did not.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: frame delays accumulate against the live hold timer
- confidence: sure

## Replay makes an uncaptured outside release appear to land on the canvas
- where: packages/replay/src/replay.ts:90 (pickTarget)
- scenario: Press on a surface, then release over a sibling element after capture fails or is unavailable. The recorder captures the release from the document with target other. Replay dispatches it on the canvas. The dispatcher's releasedOver treats an uncaptured event whose path includes the canvas as inside, even when its coordinates are outside, so hover release handling can publish or route an outside point as an inside release.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/recording.ts
- size: design
- cause: off-surface pointer releases redirected to the surface
- confidence: sure

## A recording can reject its own serialized history
- where: packages/replay/src/recordingIO.ts:179 (isSceneSnapshot)
- scenario: A host snapshots its undo stack as a JSON array of operations, including an empty array for no entries. The public history field accepts this and serializeRecording saves it. deserializeRecording rejects that same snapshot because it requires an object shape that excludes arrays, despite the host owning the history format.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: host history constrained only by the loader
- confidence: sure

## A pending picker from a torn-down attachment can disable playback indefinitely
- where: packages/replay/src/session.ts:153 (play)
- scenario: Open Play, cancel in a browser that does not emit file-input cancel, then remount the canvas with the same session and press Play again. The repository's pickFile documents that the canceled promise can stay pending and a later gesture can open a fresh picker. The session holds picking until the old promise settles, so it never calls pickFile again even after replacing the attachment.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: pending picker lifetime has no cancellation or attachment invalidation
- confidence: sure

## Event-count subscribers can miss the removal of an unhandled field chord
- where: packages/replay/src/recorder.ts:206 (createInputRecorder)
- scenario: Type an unhandled Ctrl chord in an editable field, then release the chord key while focus remains in the field. On keyup the recorder drops the undecided keydown, then skips the field release before add emits. eventCount is now lower while subscribers still have the previous count.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: field chord removal does not notify subscribers
- confidence: sure

## Pointer and wheel input inside a shadow-root canvas can bypass the replay hold
- where: packages/replay/src/liveInput.ts:46 (holdLiveInput)
- scenario: Mount the canvas in an open shadow root and scroll over it during playback. At the window capture listener the wheel event's target is retargeted to the shadow host. canvas.contains(host) is false, so the wheel passes through to the canvas dispatcher and changes its view during playback.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: event targeting checked without the composed path
- confidence: sure

## Window blur cancels replayed gestures without clearing replay's held state
- where: packages/replay/src/replay.ts:318 (replayRecording)
- scenario: Switch to another window while a replayed drag is down, then return. The dispatcher's window blur listener cancels the gesture immediately. Replay keeps the press in HeldPresses and continues sending its logged moves and release, so the drag cannot complete as recorded. This can happen in flush mode while its frame waits pause in the background.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: design
- cause: window blur disrupts playback without reconciling replay state
- confidence: sure

## Malformed clipboard bytes can bypass the loader's event-indexed error
- where: packages/replay/src/recordingIO.ts:79 (pasteFault)
- scenario: Load a plain JSON recording with a pasted file whose base64 field was truncated to a single character, such as A. Validation accepts it, then atob throws a generic decoding exception without the event number promised by the loader's validation path.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: base64 validation checks alphabet and suffix only
- confidence: sure

## Files read

packages/replay/src/canvas.ts
packages/replay/src/depSchemaAugmentation.ts
packages/replay/src/eventRecords.ts
packages/replay/src/icons.gen.ts
packages/replay/src/icons.table.ts
packages/replay/src/index.ts
packages/replay/src/liveInput.ts
packages/replay/src/moveSampler.ts
packages/replay/src/pointerLog.ts
packages/replay/src/recorder.ts
packages/replay/src/recording.ts
packages/replay/src/recordingIO.ts
packages/replay/src/replay.ts
packages/replay/src/session.ts

<!-- done: 16 findings, files read: 14 -->
