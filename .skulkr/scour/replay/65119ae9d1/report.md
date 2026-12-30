# replay: saturation

Repeated blind reviews of the area `replay` (14 files, 1016 lines) at the frozen commit
`65119ae9d1`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D73 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr ledger report replay` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       23 |  22 |       23 |  22 |   1 |       80.8 |   57.8 |    84.0% | $0.22 |    $0.01 |     2.4 |
|   3 | codex  |       25 |   5 |       28 |   8 |  19 |       29.1 |    1.1 |     4.8% | $0.28 |    $0.02 |     2.6 |
|   4 | codex  |       21 |   1 |       29 |   6 |   6 |       31.3 |    2.3 |     5.1% | $0.20 |    $0.02 |     1.9 |
|   5 | codex  |       21 |   0 |       29 |   4 |   4 |       30.6 |    1.6 |     2.9% | $0.23 |    $0.03 |     2.0 |
|   6 | codex  |        9 |   9 |       38 |  13 |   4 |       55.6 |   17.6 |    11.6% | $0.32 |    $0.03 |     1.3 |
|   7 | codex  |       12 |   5 |       43 |  11 |  11 |       47.7 |    4.7 |     7.4% | $0.36 |    $0.04 |     1.7 |
|   8 | codex  |        9 |   0 |       43 |   8 |   8 |       46.5 |    3.5 |     5.1% | $0.31 |    $0.05 |     2.0 |
|   9 | codex  |       13 |   5 |       48 |  11 |   8 |       54.7 |    6.7 |     6.9% | $0.37 |    $0.05 |     2.0 |
|  10 | codex  |       14 |   2 |       50 |  11 |   8 |       56.8 |    6.8 |     6.4% | $0.40 |    $0.05 |     2.0 |
|  11 | codex  |       15 |  15 |       65 |  26 |   8 |      103.4 |   38.4 |    14.9% | $0.53 |    $0.05 |     2.5 |
|  12 | codex  |       16 |   8 |       73 |  26 |  16 |       92.4 |   19.4 |    13.0% | $0.54 |    $0.05 |     3.1 |
|  13 | codex  |       16 |   1 |       74 |  20 |  15 |       86.3 |   12.3 |     9.1% | $0.56 |    $0.06 |     2.6 |
|  14 | codex  |       17 |   8 |       82 |  27 |  15 |      104.6 |   22.6 |    11.7% | $0.51 |    $0.06 |     2.5 |
|  15 | codex  |       14 |   2 |       84 |  28 |  14 |      110.1 |   26.1 |    11.5% | $0.49 |    $0.06 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       34 |       53.3 |   19.3 |    18.5% |       – |
| all sources | Chao2     |        15 |       84 |       15.0 |   26.1 |    11.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                     | where                                                                              | first | codex | severity |
|------|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1   | Recording picker failures bypass the replay error handler.                                                 | packages/replay/src/session.ts:110                                                 |     1 |     5 | medium   |
| D2   | Saved recordings with typed host baselines fail validation when loaded.                                    | packages/replay/src/recordingIO.ts:25 (isSceneSnapshot)                            |     2 |     4 | medium   |
| D3   | Snapshot methods are invoked without their host receiver.                                                  | packages/replay/src/session.ts:83 (toggle)                                         |     2 |     4 | medium   |
| D4   | Flush replay stays pending after abort while animation frames are suspended.                               | packages/replay/src/replay.ts:202 (replayRecording)                                |     2 |     4 | medium   |
| D5   | Replay dispatches an event even when its progress callback aborts playback.                                | packages/replay/src/replay.ts:206 (replayRecording)                                |     2 |     4 | medium   |
| D6   | Gesture-only sampling retains moves from pointers with no matching press.                                  | packages/replay/src/recorder.ts:245 (MoveSampler.keeps)                            |     2 |     4 | medium   |
| D7   | Pen hover moves lose their pen identity and replay as mouse input.                                         | packages/replay/src/recorder.ts:184 (moveRecordOf)                                 |     2 |     4 | medium   |
| D8   | Per-pointer throttle entries persist after touch gestures end.                                             | packages/replay/src/recorder.ts:273 (MoveSampler.track)                            |     2 |     3 | low      |
| D9   | Ordinary pointer moves replay as primary-button transitions.                                               | packages/replay/src/replay.ts:72 (buildPointerEvent)                               |     2 |     4 | medium   |
| D10  | Replay promotes a secondary touch to primary after the original primary touch lifts.                       | packages/replay/src/replay.ts:97 (HeldPresses.isPrimary)                           |     2 |     4 | medium   |
| D11  | Realtime replay skips the recorded delay before the first event.                                           | packages/replay/src/replay.ts:198 (replayRecording)                                |     2 |     2 | medium   |
| D12  | Case-insensitive shortcut matching can let the recording shortcut leak into the recording.                 | packages/replay/src/session.ts:60 (createRecordingSession)                         |     2 |     4 | medium   |
| D13  | Holding the recording shortcut repeatedly starts and stops recording.                                      | packages/replay/src/canvas.ts:45 (createRecordAction)                              |     2 |     2 | medium   |
| D14  | Repeated play requests can open additional pickers while the first picker is pending.                      | packages/replay/src/session.ts:110 (play)                                          |     2 |     3 | medium   |
| D15  | A picker request can survive detachment and start playback on a newer attachment.                          | packages/replay/src/session.ts:111 (play)                                          |     2 |     4 | medium   |
| D16  | Tearing down an older attachment can stop and detach a newer attachment.                                   | packages/replay/src/session.ts:66 (attach)                                         |     2 |     4 | medium   |
| D17  | AltGr keystrokes replay as Ctrl+Alt shortcuts.                                                             | packages/replay/src/replay.ts:146 (buildKeyboardEvent)                             |     2 |     3 | medium   |
| D18  | A held shortcut's release can go unrecorded when focus moves into a field.                                 | packages/replay/src/recorder.ts:351 (createInputRecorder, handleKey)               |     2 |     4 | medium   |
| D19  | Releasing a pointer outside a surface that did not capture it leaves the recorder tracking a stale drag.   | packages/replay/src/recorder.ts:371 (createInputRecorder, start)                   |     2 |     4 | medium   |
| D20  | Replay can stay pending indefinitely after abort during baseline preparation.                              | packages/replay/src/replay.ts:183 (replayRecording)                                |     2 |     3 | medium   |
| D21  | Invalid event fields can pass validation and silently replay as different input.                           | packages/replay/src/recordingIO.ts:18 (isRecordedEvent)                            |     2 |     4 | medium   |
| D22  | Legacy key releases with a case change cause an extra synthetic keyup.                                     | packages/replay/src/replay.ts:121 (HeldKeys.track)                                 |     2 |     1 | low      |
| D23  | Realtime playback drifts as event handler time accumulates in the replay schedule.                         | packages/replay/src/replay.ts:200 (replayRecording)                                |     2 |     2 | medium   |
| D24  | Chord transitions are recorded in the events-only profile.                                                 | packages/replay/src/recorder.ts:338 (createInputRecorder)                          |     3 |     2 | low      |
| D25  | A drag cancelled with Escape can replay as a commit.                                                       | packages/replay/src/recorder.ts:373 (createInputRecorder)                          |     3 |     1 | high     |
| D26  | The recorder omits shortcuts that are enabled inside text fields.                                          | packages/replay/src/recorder.ts:142 (ownedByFocus)                                 |     3 |     3 | medium   |
| D27  | Recording on an iframe canvas misses keyboard events from the iframe's document.                           | packages/replay/src/recorder.ts:373 (createInputRecorder)                          |     3 |     1 | medium   |
| D28  | A drag cancelled by window blur can replay as a commit.                                                    | packages/replay/src/recorder.ts:369 (createInputRecorder)                          |     3 |     3 | medium   |
| D29  | Stopping the recorder leaves its per-pointer throttle entries in memory.                                   | packages/replay/src/recorder.ts:380 (stop)                                         |     4 |     1 | low      |
| D30  | play() starts a replay over a recording that began while the file picker was open                          | apps/draw/src/recording/session.ts:94 (createRecordingSession → play)              |     – |     0 | low      |
| D31  | Recorder drops a wheel event's deltaMode, so line- or page-mode wheels replay at the wrong magnitude       | apps/draw/src/recorder.ts:239 (handleWheel)                                        |     – |     0 | medium   |
| D32  | Recorder drops stylus pressure and tilt, so a pen-drawn stroke replays at default pressure                 | apps/draw/src/recorder.ts:220 (handlePointer)                                      |     – |     0 | low      |
| D33  | stop() on an idle recorder returns the previous recording's scene, viewport and profile                    | apps/draw/src/recorder.ts:296 (stop)                                               |     – |     0 | low      |
| D34  | A snapshotScene that throws leaves the recorder active with no listeners attached                          | apps/draw/src/recorder.ts:274 (start)                                              |     – |     0 | medium   |
| D35  | Every event's t includes the time the baseline snapshot took, so replay timing is offset                   | apps/draw/src/recorder.ts:258 (createRecorder → start)                             |     – |     0 | low      |
| D36  | Pointermove events drop button/buttons, so chorded presses mid-drag are lost on replay                     | apps/draw/src/recorder.ts:204 (handlePointer, pointermove branch)                  |     – |     0 | low      |
| D37  | Stopping a replay mid-gesture via abort leaves the replayed pointer press held down on the canvas          | apps/draw/src/recording/session.ts:81 (play, replay.abort() path; teardown at :58) |     – |     0 | medium   |
| D38  | Key listeners on document record keys typed into app chrome, which then replay onto the canvas             | apps/draw/src/recorder.ts:286 (start) with :240 (handleKey)                        |     – |     0 | medium   |
| D39  | A recording's events are accepted without a numeric `t`, so realtime replay loses its pacing               | apps/draw/src/recordingIO.ts:18 (isRecordedEvent)                                  |     – |     0 | low      |
| D40  | Flush-mode replay cannot be stopped while its tab is hidden                                                | apps/draw/src/replay.ts:31 (rafTick)                                               |     – |     0 | low      |
| D41  | A hover move from a pen or second pointer replays as mouse pointer 1                                       | apps/draw/src/replay.ts:64 (buildPointerEvent)                                     |     – |     0 | low      |
| D42  | Stopping a replay mid-gesture leaves the synthesized pointer pressed                                       | apps/draw/src/replay.ts:163 (replayRecording)                                      |     – |     0 | medium   |
| D43  | asRecording accepts any object as the baseline scene, so replay fails late instead of at load              | apps/draw/src/recordingIO.ts:121 (asRecording)                                     |     – |     0 | medium   |
| D44  | Replayed moves take their buttons from the press, so a button chorded on or released mid-drag is lost      | apps/draw/src/replay.ts:64 (buildPointerEvent)                                     |     – |     0 | low      |
| D45  | Replayed pointermoves carry `button: 0` instead of -1, so they read as primary-button events               | apps/draw/src/replay.ts:72 (buildPointerEvent)                                     |     – |     0 | low      |
| D46  | Recorded events with malformed coordinates pass validation and can replay at the canvas origin.            | apps/draw/src/recordingIO.ts:18 (isRecordedEvent)                                  |     – |     0 | low      |
| D47  | Replay dispatches an event after its progress callback aborts playback.                                    | apps/draw/src/replay.ts:169 (replayRecording)                                      |     – |     0 | low      |
| D48  | Replay interprets line-mode wheel deltas as pixel-mode deltas.                                             | apps/draw/src/replay.ts:107 (buildWheelEvent)                                      |     – |     0 | medium   |
| D49  | Moving the canvas within the window changes where replay draws.                                            | apps/draw/src/replay.ts:68 (buildPointerEvent)                                     |     – |     0 | medium   |
| D50  | Recording import accepts a camera that cannot be restored.                                                 | apps/draw/src/recordingIO.ts:25 (isSceneSnapshot)                                  |     – |     0 | medium   |
| D51  | Reattaching a session to another canvas leaves the previous canvas's recorder running.                     | packages/replay/src/session.ts:74 (attach)                                         |     6 |     5 | medium   |
| D52  | A synchronous abort during async replay preparation can leave play pending forever.                        | packages/replay/src/replay.ts:60 (untilAborted)                                    |     6 |     5 | medium   |
| D53  | Window blur leaves recorded keys held through the rest of playback.                                        | packages/replay/src/recorder.ts:128 (handleBlur)                                   |     6 |     5 | medium   |
| D54  | A recording made on an iframe canvas reports the enclosing window's viewport size.                         | packages/replay/src/recorder.ts:164 (start)                                        |     6 |     5 | low      |
| D55  | An ignored repeated field chord can erase a previously recorded key hold.                                  | packages/replay/src/recorder.ts:136 (createFieldChords drop callback)              |     6 |     4 | medium   |
| D56  | Full recordings lose the primary flag on unheld pointer moves.                                             | packages/replay/src/eventRecords.ts:62 (moveRecordOf)                              |     6 |     2 | low      |
| D57  | A type-correct replayable event can fail to round-trip through recording storage.                          | packages/replay/src/recordingIO.ts:31 (eventFault)                                 |     6 |     3 | low      |
| D58  | A gesture that tracks uncaptured moves off the canvas loses those moves in replay.                         | packages/replay/src/recorder.ts:171 (start)                                        |     6 |     4 | medium   |
| D59  | Stopping from an event-count subscriber can save an unresolved field chord.                                | packages/replay/src/recorder.ts:150 (handleKey)                                    |     6 |     5 | medium   |
| D60  | Attaching a session to a new element leaves an in-flight replay running against the old attachment.        | packages/replay/src/session.ts:74 (createRecordingSession.attach)                  |     7 |     4 | medium   |
| D61  | Modified versions of the record shortcut are dropped from the recording even when bound to another action. | packages/replay/src/session.ts:70 (createRecordingSession)                         |     7 |     2 | medium   |
| D62  | Cleanup keyups synthesized at the end of replay report modifier keys as still held.                        | packages/replay/src/replay.ts:171 (HeldKeys.releases)                              |     7 |     1 | medium   |
| D63  | Canvas-relative replay positions drift when the canvas moves during playback.                              | packages/replay/src/replay.ts:228 (replayRecording)                                |     7 |     1 | medium   |
| D64  | A recording with missing metadata passes validation and is returned as a typed recording.                  | packages/replay/src/recordingIO.ts:163 (asRecording)                               |     7 |     3 | low      |
| D65  | A full recording keeps per-pointer throttle entries for hover pointers that have departed.                 | packages/replay/src/moveSampler.ts:29 (keeps)                                      |     9 |     2 | low      |
| D66  | Context-menu events are not recorded, so a replay misses canvas context-menu actions.                      | packages/replay/src/recorder.ts:17 (POINTER_TYPES)                                 |     9 |     1 | medium   |
| D67  | Window-level key capture records typing inside text fields that live in a shadow root.                     | packages/replay/src/recorder.ts:24 (ownerOf)                                       |     9 |     1 | medium   |
| D68  | A full recording does not record the pointer leaving the canvas, so a replayed hover never ends.           | packages/replay/src/recorder.ts:17 (POINTER_TYPES)                                 |     9 |     2 | medium   |
| D69  | Legacy modifier fields holding strings pass import validation and replay as modifiers turned on.           | packages/replay/src/recordingIO.ts:21 (BOOLEAN_FIELDS)                             |     9 |     1 | low      |
| D70  | A buttonless move leaves the recorder holding a pointer the engine has already released.                   | packages/replay/src/pointerLog.ts:30 (move)                                        |    10 |     1 | medium   |
| D71  | A text widget's private shortcut is recorded as a canvas shortcut.                                         | packages/replay/src/recorder.ts:75 (createFieldChords)                             |    10 |     1 | medium   |
| D72  | Recorder subscribers are not notified when an unhandled field shortcut is removed from the recording       | packages/replay/src/recorder.ts:207 (createInputRecorder)                          |    11 |     2 | low      |
| D73  | Recording validation rejects files whose host undo history is a JSON array                                 | packages/replay/src/recordingIO.ts:179 (isSceneSnapshot)                           |    11 |     5 | medium   |
| D74  | A live pointer release off the canvas during replay terminates a recorded drag                             | packages/replay/src/liveInput.ts:57 (holdLiveInput)                                |    11 |     4 | medium   |
| D75  | Live canvas input escapes the replay's input hold when the canvas is inside a shadow root                  | packages/replay/src/liveInput.ts:46 (holdLiveInput)                                |    11 |     4 | medium   |
| D76  | Keystrokes made in a modal are recorded as canvas commands                                                 | packages/replay/src/liveInput.ts:6 (ownerOf)                                       |    11 |     5 | medium   |
| D77  | Pointer entry is not recorded, so over-only bindings do not get the event they need in replay              | packages/replay/src/recording.ts:100 (POINTER_TYPES)                               |    11 |     5 | medium   |
| D78  | Concurrent replays in one window swallow each other's events                                               | packages/replay/src/liveInput.ts:52 (holdLiveInput)                                |    11 |     5 | medium   |
| D79  | Paste recording keeps clipboard data that only a host widget consumed                                      | packages/replay/src/recorder.ts:158 (decidePastes)                                 |    11 |     5 | medium   |
| D80  | Stopping from a paste's count notification saves a paste that is still undecided                           | packages/replay/src/recorder.ts:200 (handlePaste)                                  |    11 |     5 | medium   |
| D81  | The recorder omits OS drops that mutate the scene                                                          | packages/replay/src/recorder.ts:230 (createInputRecorder)                          |    11 |     1 | medium   |
| D82  | Flush playback can turn a short touch tap into a long press                                                | packages/replay/src/replay.ts:364 (play)                                           |    11 |     5 | medium   |
| D83  | Starting a replay cancels unrelated gestures and closes keymaps throughout the window                      | packages/replay/src/replay.ts:304 (endLiveInput)                                   |    11 |     1 | medium   |
| D84  | A canceled file dialog can permanently disable Play                                                        | packages/replay/src/session.ts:153 (createRecordingSession.play)                   |    11 |     3 | medium   |
| D85  | WebKit trackpad pinch changes are not recorded                                                             | packages/replay/src/recorder.ts:230 (createInputRecorder)                          |    11 |     1 | medium   |
| D86  | Supplying an iframe's window as the recording surface captures keys from the parent document               | packages/replay/src/recorder.ts:23 (documentOf)                                    |    11 |     1 | low      |
| D87  | Off-canvas drag moves are replayed as canvas hover                                                         | packages/replay/src/replay.ts:90 (pickTarget)                                      |    12 |     2 | medium   |
| D88  | A finished replay can leave the canvas eligible for pointer-over shortcuts                                 | packages/replay/src/replay.ts:372 (play)                                           |    12 |     2 | medium   |
| D89  | Stopping a recording can erase the elapsed time that triggered a hold, so the hold is lost on replay       | packages/replay/src/recorder.ts:240 (stop)                                         |    12 |     1 | medium   |
| D90  | Invalid clipboard base64 passes validation and bypasses the recording error                                | packages/replay/src/recordingIO.ts:79 (pasteFault)                                 |    12 |     2 | low      |
| D91  | A shortcut recorded in a text field can replay as a different action                                       | packages/replay/src/replay.ts:90 (pickTarget)                                      |    12 |     3 | medium   |
| D92  | A keyboard-opened context menu can replay as a pointer's context menu                                      | packages/replay/src/eventRecords.ts:83 (menuRecordOf)                              |    12 |     1 | low      |
| D93  | A window blur during replay cancels the dispatcher's replayed gesture while playback continues             | packages/replay/src/replay.ts:313 (replayRecording)                                |    12 |     2 | medium   |
| D94  | Pasted files acquire a new modification date each time the recording is loaded                             | packages/replay/src/recordingIO.ts:107 (withFilesDecoded)                          |    12 |     1 | low      |
| D95  | Stopping from the recorder subscriber can overwrite a recording restarted during stop                      | packages/replay/src/recorder.ts:245 (stop)                                         |    13 |     1 | low      |
| D96  | A throwing playback notification wedges the session in playing state                                       | packages/replay/src/session.ts:167 (play)                                          |    14 |     1 | medium   |
| D97  | Recorded context menus lose the pointer identity used to associate them with a press                       | packages/replay/src/eventRecords.ts:83 (menuRecordOf)                              |    14 |     1 | low      |
| D98  | Session Stop is ignored once its attached element disappears                                               | packages/replay/src/session.ts:126 (toggle)                                        |    14 |     1 | medium   |
| D99  | Playback can restore and dispatch to a surface that was replaced during file loading                       | packages/replay/src/session.ts:173 (play)                                          |    14 |     1 | medium   |
| D100 | Recordings retain canvas-presence entries for canceled touches that never leave                            | packages/replay/src/pointerLog.ts:78 (publish)                                     |    14 |     1 | low      |
| D101 | A live click can still run canvas controls during playback                                                 | packages/replay/src/liveInput.ts:21 (CANVAS_TYPES)                                 |    14 |     2 | medium   |
| D102 | Live playback blocks field shortcuts even when the canvas has no matching binding                          | packages/replay/src/liveInput.ts:54 (holdLiveInput)                                |    14 |     1 | medium   |
| D103 | A keyboard-only replay can run actions on the currently active canvas instead of the replay's own          | packages/replay/src/replay.ts:345 (play)                                           |    14 |     1 | medium   |
| D104 | Realtime catch-up can turn two clicks into a double-click                                                  | packages/replay/src/replay.ts:362 (play)                                           |    15 |     1 | medium   |
| D105 | A live key release in a focused control can end a replayed held key                                        | packages/replay/src/liveInput.ts:54 (holdLiveInput)                                |    15 |     1 | medium   |
