## Recorder subscribers miss the removal of an unhandled field shortcut
- where: packages/replay/src/recorder.ts:207 (createInputRecorder)
- scenario: Type an unbound Ctrl shortcut in a text input and then another ordinary letter in that input. The first keydown provisionally increments eventCount and notifies subscribers. The next key settles and removes it, then returns without adding an event because the field owns the new key. Subscribers keep displaying the old eventCount even though it decreased.
- evidence: read
- severity: low
- fix:
- size: function
- cause: chord removal mutates the event list without notifying
- confidence: sure

## Recording files reject host undo histories that are JSON arrays
- where: packages/replay/src/recordingIO.ts:179 (isSceneSnapshot)
- scenario: A RecordingHost snapshots its undo history as an array of commands, a JSON shape permitted by the declared unknown history field and the reader's own description. serializeRecording writes it successfully, but deserializeRecording rejects the saved snapshot before the host can restore it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: object-only check on opaque host data
- confidence: sure

## Replay lets an off-canvas live release terminate a recorded drag
- where: packages/replay/src/liveInput.ts:57 (holdLiveInput)
- scenario: During a replayed mouse drag, click and release on a sidebar outside the canvas. That physical mouse has the same pointer ID as the replay's mouse. The hold filters off-canvas moves of the ID but lets the real pointerup reach the document listeners that own the replayed press, ending it before the recorded release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: held-pointer filtering covers moves only
- confidence: sure

## Live canvas input escapes the hold inside a shadow root
- where: packages/replay/src/liveInput.ts:46 (holdLiveInput)
- scenario: Mount the replay canvas inside an open shadow root and click or scroll it during playback. The window capture listener sees the shadow host as the event target, so the containment test fails and the input reaches the canvas dispatcher during replay.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: target retargeting at the shadow boundary
- confidence: sure

## Replay records modal keystrokes as canvas commands
- where: packages/replay/src/liveInput.ts:6 (ownerOf)
- scenario: While recording, open a modal outside the canvas and press Escape with focus on a button. The dispatcher rejects the key through its modal guard. The recorder classifies it as a page key and keeps it, and replay sends it to the canvas, where it can run the canvas Escape binding. A live Escape aimed at the modal is also swallowed during replay.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard ownership omits the dispatcher modal guard
- confidence: sure

## Replay loses pointer entry needed by over-only bindings
- where: packages/replay/src/recording.ts:100 (POINTER_TYPES)
- scenario: Start recording with the default gesture-only profile, move a mouse onto the canvas without pressing, and use an over-only key binding. The dispatcher learns the pointer is over from pointerenter or the idle move. The recording keeps neither, so replay started with the mouse outside cannot run the same binding.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/pointerLog.ts, packages/replay/src/replay.ts
- size: design
- cause: pointer entry has no record independent of sampled movement
- confidence: sure

## Concurrent replays in one window swallow each other's events
- where: packages/replay/src/liveInput.ts:52 (holdLiveInput)
- scenario: Start replayRecording on two canvases in the same window and let both play keyboard events. Each window capture guard has its own synthetic-dispatch counter. When one replay dispatches a key, the other guard sees a page key with its own counter at zero and blocks it before the dispatcher sees it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: replay dispatch exemption is private to one window listener
- confidence: sure

## Paste recording keeps clipboard data consumed only by a host widget
- where: packages/replay/src/recorder.ts:158 (decidePastes)
- scenario: While recording, paste onto a focused non-editable upload widget with its own paste listener that calls preventDefault. The window capture records the clipboard and later sees the canceled default, so the upload's contents are saved and subsequently replayed to the canvas even though its paste channel had no part in the original.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: function
- cause: any preventDefault is credited to the canvas
- confidence: sure

## Stopping from a paste count notification saves an undecided paste
- where: packages/replay/src/recorder.ts:200 (handlePaste)
- scenario: A recorder subscriber stops recording after a fixed event count. If a paste brings the count to its limit, add notifies the subscriber before the paste enters the pending list. stop returns a recording containing the clipboard even if no paste handler takes it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: paste publication precedes pending registration
- confidence: sure

## The recorder omits OS drops that mutate the scene
- where: packages/replay/src/recorder.ts:230 (createInputRecorder)
- scenario: Start a recording in a canvas with a drop binding and drag an image from the desktop onto it. The dispatcher imports the image from the drop, but the recorder never listens for drop or stores its payload. Replay restores the pre-drop snapshot and never imports the image.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/eventRecords.ts, packages/replay/src/recordingIO.ts, packages/replay/src/replay.ts
- size: design
- cause: supported dispatcher input absent from recording format
- confidence: sure

## Flush playback can turn a short touch tap into a long press
- where: packages/replay/src/replay.ts:364 (play)
- scenario: Flush a recording containing a touch tap whose recorded duration is below the long-press threshold. If the page is backgrounded after pointerdown, its animation-frame wait can outlast the threshold while the recognizer's real-time timer fires. The recorded pointerup arrives after returning to the tab, after a long-press action the original tap never produced.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame wait can exceed the recognizer's wall-clock threshold
- confidence: likely

## Starting a replay cancels unrelated gestures and closes keymaps throughout the window
- where: packages/replay/src/replay.ts:304 (endLiveInput)
- scenario: Keep a keymap open or an interaction engaged on a second canvas in the same window, then replay on the first canvas. The synthetic window blur reaches both dispatchers. Each cancels its active pointers, releases its keys and closes its keymaps, including those on the unrelated canvas.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: canvas reset is implemented as a broadcast window blur
- confidence: sure

## A canceled file dialog can permanently disable Play
- where: packages/replay/src/session.ts:153 (createRecordingSession.play)
- scenario: WeaselDraw's host uses storage's pickFile, which documents that canceling in a browser that omits the file input's cancel event leaves its promise pending and permits a new pick on the next user gesture. The session keeps picking true until that promise settles, so subsequent Play clicks never call pickFile again. Reattaching the same session also leaves it locked.
- evidence: read
- severity: medium
- fix: packages/storage/src/fileIO.ts, apps/draw/src/recording/useRecording.ts
- size: design
- cause: session assumes the host picker always settles
- confidence: sure

## WebKit trackpad pinch changes disappear from recordings
- where: packages/replay/src/recorder.ts:230 (createInputRecorder)
- scenario: Record a canvas zoom driven by the dispatcher's WebKit trackpad pinch channel. The browser supplies gesturestart, gesturechange and gestureend with scale and rotation. The recorder captures none of them, so the replay restores the starting camera and skips the zoom.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts, packages/replay/src/replay.ts
- size: design
- cause: native pinch channel has no recording representation
- confidence: sure

## An iframe window supplied as the recording surface captures keys from the parent
- where: packages/replay/src/recorder.ts:23 (documentOf)
- scenario: Give createInputRecorder an iframe canvas and its contentWindow as the surface so it can capture pointer input across that frame. Window is an EventTarget but has no nodeType, so the recorder attaches key, paste and blur listeners to the caller's parent window, misses the frame's keys and reports the parent's viewport.
- evidence: read
- severity: low
- fix:
- size: line
- cause: surface document lookup handles nodes only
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

<!-- done: 14 findings, files read: 14 -->
