## A JSON-compatible history can fail to load after being saved
- where: packages/replay/src/recordingIO.ts:179 (isSceneSnapshot)
- scenario: A host snapshots its undo stack as an array of edits in the documented host-defined history field. Serialization saves the array, then loading rejects the baseline before the host can restore it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: object-only validation of opaque host history
- confidence: sure

## Replay lets a real mouse release end a recorded drag
- where: packages/replay/src/liveInput.ts:57 (holdLiveInput)
- scenario: During a replayed mouse drag, click and release the real mouse on a toolbar outside the canvas. When the mouse has the recorded pointer ID, its pointerup reaches the dispatcher's document-level release listener and ends the drag at the toolbar before the recorded release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: off-canvas filtering checks pointer moves only
- confidence: sure

## A modal's Escape key is recorded and swallowed as canvas input
- where: packages/replay/src/liveInput.ts:6 (ownerOf)
- scenario: Focus a button in a modal outside the canvas and press Escape. The keyboard dispatcher checks inModalOver and leaves it to the dialog, but the recorder classifies it as page input and saves it, where a later replay can deliver it to a canvas Escape binding. During replay the same classification stops the dialog's key handler from receiving Escape.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keyboard ownership omits the dispatcher's modal check
- confidence: sure

## A paste handled elsewhere can be saved and replayed on the canvas
- where: packages/replay/src/recorder.ts:156 (decidePastes)
- scenario: While canvas recording is on, paste into a separate focused widget that handles paste on a non-editable element, such as another canvas with its own paste binding. Its preventDefault makes the recorder save that widget's clipboard payload. Replay then delivers the payload to the recorded canvas.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/paste.ts
- size: design
- cause: default prevention does not identify which surface took the paste
- confidence: sure

## Stopping from a recorder subscription can save an unclaimed paste
- where: packages/replay/src/recorder.ts:196 (handlePaste)
- scenario: A caller uses subscribe and eventCount to stop at a recording limit. The event that reaches the limit is a paste no binding takes. add emits before the paste enters the pending list, so a synchronous stop returns the recording with the clipboard contents still in it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count notification precedes pending-paste registration
- confidence: sure

## Pointer entry can activate a shortcut live but be missing on replay
- where: packages/replay/src/recording.ts:100 (POINTER_TYPES)
- scenario: With gesture-only recording on, move onto the canvas without pressing a button, then use an over binding such as the key-scope test's q binding. Live pointerenter makes the dispatcher eligible. The recording keeps the key alone, so replay from outside the canvas never establishes pointer-over and misses the binding.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/replay.ts
- size: design
- cause: the format and capture omit pointer arrival
- confidence: sure

## Off-canvas drag moves are replayed as canvas hover
- where: packages/replay/src/replay.ts:90 (pickTarget)
- scenario: Drag over a sibling toolbar after leaving the canvas. The recorder follows the held pointer on the document and classifies the toolbar move as other. Playback dispatches it at the canvas, so the canvas's pointer-over handler sees an arrival and can activate over bindings. The live move reached document drag tracking alone.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/recorder.ts
- size: design
- cause: off-surface pointer continuation shares the generic other-target fallback
- confidence: sure

## A replay can leave the canvas eligible for pointer-over shortcuts
- where: packages/replay/src/replay.ts:372 (play)
- scenario: Keep the real mouse over a toolbar while playing a full recording that ends with a hover move on the canvas. The synthetic move sets the dispatcher's pointer-over flag. Playback releases keys and presses but sends no leave, so a subsequent key typed with the real mouse still outside can run an over binding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown tracks presses and keys without tracking synthetic hover
- confidence: sure

## Flush replay can turn a brief touch into a long press
- where: packages/replay/src/replay.ts:364 (play)
- scenario: Record a stationary touch in full mode with throttleMs set to zero on a high-input-rate device, releasing before the long-press threshold. Flush yields a frame for each sampled move, so on a slower display the recognizer's real-time hold timer can expire before the replay gets to the release, even though the event timestamps describe a short touch.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: frame pacing stretches real elapsed time while a recognizer timer is armed
- confidence: sure

## Stopping a recording can erase the time that triggered a hold
- where: packages/replay/src/recorder.ts:240 (stop)
- scenario: Hold a finger still until its long-press action fires, then stop recording with the other hand while the finger remains down. The saved recording can end at the finger's pointerdown, because there is no release, no later input, and no recorded stop time. Playback cancels the finger immediately after dispatching the press and never reaches the long-press.
- evidence: read
- severity: medium
- fix: packages/replay/src/recording.ts, packages/replay/src/replay.ts, packages/replay/src/recordingIO.ts
- size: design
- cause: recording duration is inferred from the last captured input
- confidence: sure

## Concurrent replays can swallow each other's input
- where: packages/replay/src/liveInput.ts:51 (holdLiveInput)
- scenario: Start two public replayRecording calls on two canvases in the same window with overlapping timelines. A synthetic key from the first replay bypasses only its own hold. The second hold stops it at window capture, so the first canvas never sees the key even though its replay reports progress.
- evidence: read
- severity: medium
- fix: packages/replay/src/replay.ts
- size: design
- cause: each hold's synthetic-dispatch exemption is local while its keyboard filter is window-wide
- confidence: sure

## Invalid clipboard base64 bypasses the recording error
- where: packages/replay/src/recordingIO.ts:79 (pasteFault)
- scenario: Load a JSON recording with a pasted file whose base64 data is the incomplete string YQ=. The validator accepts it, then atob throws a generic InvalidCharacterError in decoding instead of identifying the bad clipboard item in the recording.
- evidence: read
- severity: low
- fix:
- size: line
- cause: base64 validation checks characters without validating padding length
- confidence: sure

## A shortcut recorded in a text field can replay as a different action
- where: packages/replay/src/replay.ts:90 (pickTarget)
- scenario: Bind F2 both to an action eligible in fields and to a higher-ranked canvas-only action. Press F2 in a text field. The recorder keeps the event because the in-field binding took it. Replay targets the canvas, where the dispatcher offers it without the original field restriction and can run the higher-ranked canvas-only action.
- evidence: read
- severity: medium
- fix: packages/replay/src/recorder.ts, packages/replay/src/recording.ts
- size: design
- cause: replay collapses field-owned chord targets into the canvas target
- confidence: sure

## A keyboard context menu can replay as a pointer's menu
- where: packages/replay/src/eventRecords.ts:83 (menuRecordOf)
- scenario: On a browser reporting contextmenu as a PointerEvent, use the keyboard Context Menu key near a held or just-released secondary press. The native event identifies itself as having no pointer, so nativeMenus leaves it for the keyboard menu path. The recorder drops that identity and replay creates a MouseEvent, so the coordinate fallback can consume it as the secondary press's menu.
- evidence: read
- severity: low
- fix: packages/replay/src/replay.ts
- size: function
- cause: pointer identity is discarded on contextmenu
- confidence: sure

## A window blur cancels the dispatcher's replayed gesture while playback continues
- where: packages/replay/src/replay.ts:313 (replayRecording)
- scenario: Switch to another window during a replayed drag. The window blur cancels the dispatcher's held gesture. Replay keeps its own press and proceeds to send the recorded moves and release, which cannot commit the canceled drag.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live blur reaches the dispatcher without invalidating the replay's held state
- confidence: sure

## Pasted files acquire a new modification date on each load
- where: packages/replay/src/recordingIO.ts:107 (withFilesDecoded)
- scenario: Paste a file with an existing modification date into a host that uses File.lastModified, save the recording, then replay it from disk. The in-memory recording carries the original File. Serialization drops lastModified and deserialization constructs a File dated at load time.
- evidence: read
- severity: low
- fix:
- size: function
- cause: encoded clipboard file omits lastModified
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
