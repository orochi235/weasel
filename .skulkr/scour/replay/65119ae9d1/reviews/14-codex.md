## Default recordings lose canvas entry needed by pointer-over key bindings
- where: packages/replay/src/recording.ts:100 (POINTER_TYPES)
- scenario: Under the default gesture-only profile, move onto the canvas without a button held and press a key with an `over` binding. The live dispatcher sees pointerenter and marks the pointer over the canvas. The recording omits both the enter and the idle move, so the key misses its binding when replay starts with the pointer outside.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/pointerLog.ts, packages/replay/src/replay.ts
- size: design
- cause: only the exit half of the pointer boundary is recorded
- confidence: sure

## Modal keystrokes are recorded as canvas input and blocked during replay
- where: packages/replay/src/liveInput.ts:6 (ownerOf)
- scenario: With a modal dialog open over the canvas, press Escape while focus is on a non-editable dialog container. The dispatcher excludes the modal's key via inModalOver, but ownerOf classifies it as a page key. The recorder keeps it and replay retargets it to the canvas. During playback, the same ownership error stops that Escape from reaching the dialog.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: line
- cause: keyboard ownership omits the modal check
- confidence: sure

## A recording with an array-based history saves successfully and then fails to load
- where: packages/replay/src/recordingIO.ts:179 (isSceneSnapshot)
- scenario: A host uses an array of undo entries for RecordingBaseline.history, as the documented host-defined JSON shape permits. serializeRecording writes the array, but deserializeRecording rejects the file because isObject excludes arrays. A saved recording should round-trip a host-defined history.
- evidence: read
- severity: medium
- fix: packages/replay/src/recordingIO.ts
- size: line
- cause: host history validated as a plain object
- confidence: sure

## Concurrent replays on two canvases block each other's recorded keys
- where: packages/replay/src/liveInput.ts:52 (holdLiveInput)
- scenario: Replay two recordings concurrently on two canvases in the same window. Each installs a window capture listener, and its replaying callback grants an exception only in that listener. The other listener stops the synthetic key or paste before either canvas can receive it, even though both runs finish successfully.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: design
- cause: replay-event exemption is local to one of several window-wide holds
- confidence: sure

## A throwing playback notification wedges the session in playing state
- where: packages/replay/src/session.ts:167 (play)
- scenario: A host's changed callback throws on the notification that playback is starting, for example while updating a just-disposed host view. play rejects outside the cleanup block with replay still set. Subsequent play calls only abort that stale controller and toggle never starts a recording.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: line
- cause: notification outside the replay cleanup scope
- confidence: sure

## Flush can turn a short touch tap into a long press
- where: packages/replay/src/replay.ts:364 (play)
- scenario: A finger is held for 400 ms with a few dozen small sampled motions, then released before the 500 ms default long-press threshold. Each flush iteration waits for a separate frame and a fresh recorded gap, so a 30 Hz display or busy rendering can stretch those gaps beyond 500 ms. The recognizer's real timer then fires while the finger is still replayed as held.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: design
- cause: per-event frame floor and relative waits accumulate during a timed hold
- confidence: sure

## A replayed hover remains active after playback ends
- where: packages/replay/src/replay.ts:374 (play)
- scenario: Replay a full recording that ends with a hover move inside the canvas while the real pointer stays outside. The synthetic move sets the dispatcher's pointer-over state and may open a hover interaction. Teardown only cancels presses and releases keys. The real pointer can keep moving outside without a canvas pointerleave, leaving hover and over-key routing active after replay.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: design
- cause: teardown tracks only presses and keys
- confidence: sure

## Recorded context menus lose the pointer identity used to associate them with a press
- where: packages/replay/src/eventRecords.ts:83 (menuRecordOf)
- scenario: In a browser that reports contextmenu as a PointerEvent, use the keyboard Context Menu key while a pen is held near the menu's origin. The dispatcher can distinguish the keyboard event's empty pointer type from the pen's menu. Replay discards pointerId and pointerType and emits a MouseEvent, so nativeMenus may associate the keyboard menu with the nearby pen and consume it as that hold's menu instead.
- evidence: read
- severity: low
- fix: packages/replay/src/replay.ts
- size: function
- cause: pointer-originated and keyboard-originated context menus are reduced to the same mouse fields
- confidence: sure

## Shadow DOM retargeting lets real pointer and wheel input reach a replaying canvas
- where: packages/replay/src/liveInput.ts:46 (holdLiveInput)
- scenario: Put the replay target inside an open shadow root and scroll over it during playback. At the window the wheel event's target is retargeted to the shadow host, so canvas.contains is false even though the event path reaches the canvas. The live wheel can zoom the scene underneath the replay.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: line
- cause: window capture checks the retargeted target instead of the composed path
- confidence: sure

## A paste prevented by a page widget is saved as though a canvas binding took it
- where: packages/replay/src/recorder.ts:158 (decidePastes)
- scenario: Paste into a non-editable custom widget on the same page that handles paste and calls preventDefault itself. The window capture listener copies the clipboard, and decidePastes keeps it even though the widget prevented the canvas dispatcher from ever taking it. Replay retargets the widget's paste to the canvas, where an ingest binding can act on it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: function
- cause: defaultPrevented used as proof of canvas ownership
- confidence: sure

## Stopping from an event-count listener saves a paste before its ownership is known
- where: packages/replay/src/recorder.ts:201 (handlePaste)
- scenario: Subscribe to eventCount and call stop at a recording's event limit. If the last event is a page paste no binding takes, add notifies the subscriber before handlePaste adds the pending ownership check. stop returns the clipboard data in the recording even though the paste is supposed to be discarded.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts
- size: function
- cause: capture emits an externally observable change before registering paste bookkeeping
- confidence: sure

## Session Stop is ignored once its attached element disappears
- where: packages/replay/src/session.ts:126 (toggle)
- scenario: Start recording with an attached getter that returns a mounted canvas, then let the ref go null without replacing the attachment, as when the canvas is conditionally hidden. Calling toggle to stop returns early, leaving the recorder's listeners active on the window and the detached surface. The session should stop and save an active recording even when it cannot start a new one.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: line
- cause: start-only surface requirement applied to stop
- confidence: sure

## Playback can restore and dispatch to a surface that was replaced during file loading
- where: packages/replay/src/session.ts:173 (play)
- scenario: Pick a file and let deserialization start, then remount the canvas under the same attachment getter while that file is still loading. The session checks the getter before the asynchronous read, but afterward checks only the abort signal. It restores the baseline and starts replay on the disconnected original element.
- evidence: read
- severity: medium
- fix: packages/replay/src/session.ts
- size: line
- cause: attachment target identity checked before the last asynchronous boundary
- confidence: sure

## Recordings retain canvas-presence entries for canceled touches that never leave
- where: packages/replay/src/pointerLog.ts:78 (publish)
- scenario: A touch sequence is canceled on the canvas, such as when the window loses focus, and the pointer never delivers a leave to the surface. cancelAll removes the press but publishes a cancellation that adds its ID back to onCanvas. Across canceled gestures whose touch IDs are not reused, stale entries accumulate for the lifetime of the recording.
- evidence: read
- severity: low
- fix: packages/replay/src/pointerLog.ts
- size: function
- cause: cancellation adds persistent canvas-presence bookkeeping
- confidence: sure

## A live click can still run canvas controls during playback
- where: packages/replay/src/liveInput.ts:21 (CANVAS_TYPES)
- scenario: Replay on a surface element that contains an interactive child, and click that child during playback. The hold stops propagation of pointerdown and pointerup but never intercepts click. The browser still produces click, so the child's handler can mutate the same UI the replay is driving.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: line
- cause: click omitted from the capture filter
- confidence: sure

## Live playback blocks field shortcuts even when the canvas has no matching binding
- where: packages/replay/src/liveInput.ts:54 (holdLiveInput)
- scenario: During playback, use Ctrl+Enter in a focused textarea whose own keydown handler submits a form, with no canvas inFields binding for that chord. The ordinary dispatcher offers the chord to bindings and leaves it to the field when none takes it. The replay hold sees binding eligibility and stops propagation before the textarea's handler can run.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: design
- cause: eligibility for a binding treated as ownership of the key
- confidence: sure

## A keyboard-only replay can run actions on the currently active canvas
- where: packages/replay/src/replay.ts:345 (play)
- scenario: Record keyboard actions on canvas A, activate canvas B in the same window, then invoke replayRecording programmatically for A. Dispatching a synthetic key at A does not confer key ownership. Each dispatcher hears it on the window, and B can act on it while A declines it. This can edit the wrong scene.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: design
- cause: DOM event target used in place of dispatcher key ownership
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

<!-- done: 17 findings, files read: 14 -->
