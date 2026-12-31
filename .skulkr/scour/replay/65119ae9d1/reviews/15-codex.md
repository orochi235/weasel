## A live release outside the canvas can end a replayed drag
- where: packages/replay/src/liveInput.ts:57 (holdLiveInput)
- scenario: While replay holds mouse pointer 1 in a drag, press and release the real mouse on app chrome outside the canvas. The hold blocks matching moves but lets the up reach the document capture release listener, which can end the replay's press and commit it ahead of the recorded release.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: held pointer filtering covers only moves
- confidence: sure

## A native click can reach the surface during replay
- where: packages/replay/src/liveInput.ts:19 (CANVAS_TYPES)
- scenario: Click an attached surface while replay runs. Stopping propagation of pointerdown and pointerup leaves the browser free to synthesize click, which is missing from the hold's event list and reaches the surface's click handlers.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: click absent from capture filter
- confidence: sure

## Paste can escape filtering when an event-count subscriber stops recording
- where: packages/replay/src/recorder.ts:200 (handlePaste)
- scenario: A subscriber stops at an event-count limit when a clipboard paste is captured. add notifies it before the paste enters the pending filter, so stop returns the clipboard contents even though no handler has accepted the paste.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: publication precedes registration for filtering
- confidence: sure

## A recorder can save host history that the loader refuses
- where: packages/replay/src/recordingIO.ts:179 (isSceneSnapshot)
- scenario: A host snapshots its undo stack as a JSON array of commands, allowed by RecordingBaseline.history and its host-format contract. Saving works, but loading rejects the recorder's own file as missing a restorable scene.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: opaque host history is restricted to plain objects on load
- confidence: sure


## Replaying a captured text-field chord can run a different binding
- where: packages/replay/src/replay.ts:90 (pickTarget)
- scenario: In a text field, press Ctrl+S with an inFields binding and a competing higher-priority page-only binding. The recorder keeps the chord because the inFields binding handled it. Replay dispatches it on the canvas, where the dispatcher sees a page chord and can select the competing binding or send the chord to a keymap.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/recording.ts, packages/replay/src/recordingIO.ts, packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: serialization drops field routing context
- confidence: sure

## Modal keystrokes leak into recordings and are swallowed during playback
- where: packages/replay/src/liveInput.ts:6 (ownerOf)
- scenario: With the canvas behind a modal, press Escape from a focused modal button. The keyboard dispatcher declines the keystroke via inModalOver. The recorder treats it as page input and later replays it on the canvas. During playback the same ownership error stops Escape before it reaches the modal.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: keyboard ownership omits the dispatcher's modal check
- confidence: sure

## The live hold misses input inside a shadow root
- where: packages/replay/src/liveInput.ts:46 (holdLiveInput)
- scenario: Play a recording on a canvas mounted in an open shadow root and wheel or press over it. The window capture listener sees the shadow host as event.target, so canvas.contains is false and the canvas receives live input during replay.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hit classification uses the retargeted event target
- confidence: sure

## Page handlers can cause unrelated clipboard contents to be saved
- where: packages/replay/src/recorder.ts:158 (decidePastes)
- scenario: Paste while focused on a noneditable page widget that handles paste and calls preventDefault for its own UI, with the canvas dispatcher declining it. Recording saves that widget's clipboard payload and replay offers it to the canvas's paste bindings.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: function
- cause: browser default suppression is treated as proof that the canvas took the paste
- confidence: sure

## Pointer entry can activate an over binding with no input recorded for it
- where: packages/replay/src/recording.ts:100 (POINTER_TYPES)
- scenario: Hold a key with an over binding off the canvas and move onto it without a pointer button down. The dispatcher starts the binding on pointerenter. The default profile drops the idle pointermove and never records pointerenter, so replay from an outside pointer state misses the binding entirely.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/replay.ts, packages/replay/src/pointerLog.ts
- size: design
- cause: pointer-over entry is absent from the recorded event vocabulary
- confidence: sure

## Concurrent replays can silently block one another's events
- where: packages/replay/src/replay.ts:313 (replayRecording)
- scenario: Start a long replay and invoke the public replay API again on the same canvas before it finishes. Each run's capture hold exempts only its own synthetic dispatch, so the other run intercepts its pointer and key events. Both calls can report progress and resolve after dropping input.
- evidence: read
- severity: medium
- fix: packages/replay/src/liveInput.ts
- size: design
- cause: replay ownership is local to each invocation
- confidence: sure

## A stalled file pick can disable Play for the whole session
- where: packages/replay/src/session.ts:153 (play)
- scenario: Cancel WeaselDraw's file picker on a browser that delivers neither change nor cancel, an outcome documented by the storage picker. Its promise stays pending, and the session's picking guard blocks every future Play gesture even after replacing its attachment.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: picker ownership has no recovery when a host pick never settles
- confidence: sure

## Flush pacing can turn a short touch into a long press
- where: packages/replay/src/replay.ts:364 (play)
- scenario: Replay a short stationary touch tap in flush mode and background the tab between down and up, or let a slow frame delay the up. The pending frame gates the up even after its recorded delay passed, while the recognizer's wall-clock timer can fire a long press that never happened in the recording.
- evidence: read
- severity: medium
- fix: packages/gestures/src/recognizer/longPressHold.ts
- size: design
- cause: recognizer timers and replayed releases advance on different clocks
- confidence: sure

## Realtime catch-up can turn two clicks into a double-click
- where: packages/replay/src/replay.ts:362 (play)
- scenario: A busy main thread stalls playback until both recorded clicks are overdue. The two clicks were a second apart in the recording, but replay dispatches both right away with fresh native timestamps, so the recognizer can classify them as a double-click.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: overdue events retain dispatch-time timestamps
- confidence: sure

## A live key release in a focused control can end a replayed held key
- where: packages/replay/src/liveInput.ts:54 (holdLiveInput)
- scenario: While a replay holds Space for a canvas key-held action, focus a toolbar button and press and release real Space. The hold correctly lets the button's keyboard events through, but the dispatcher's window capture keyup unconditionally releases the replay's Space by physical code before the recorded release arrives.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts, packages/routing/src/interactions/dispatcher/channels/keysDown.ts
- size: design
- cause: focus ownership does not isolate releases of replay-held keys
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
