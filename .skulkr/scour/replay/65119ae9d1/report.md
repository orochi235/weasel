# replay: saturation

Repeated blind reviews of the area `replay` (9 files, 1016 lines) at the frozen commit
`65119ae9d1`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.26. `skulkr scour report replay` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       29 |       30.6 |    1.6 |     2.9% |       – |
| all sources | Chao2     |         5 |       29 |        5.0 |    1.6 |     2.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                   | where                                                                | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Recording picker failures bypass the replay error handler.                                               | packages/replay/src/session.ts:110                                   |     1 |     5 | medium   |
| D2  | Saved recordings with typed host baselines fail validation when loaded.                                  | packages/replay/src/recordingIO.ts:25 (isSceneSnapshot)              |     2 |     4 | medium   |
| D3  | Snapshot methods are invoked without their host receiver.                                                | packages/replay/src/session.ts:83 (toggle)                           |     2 |     4 | medium   |
| D4  | Flush replay stays pending after abort while animation frames are suspended.                             | packages/replay/src/replay.ts:202 (replayRecording)                  |     2 |     4 | medium   |
| D5  | Replay dispatches an event even when its progress callback aborts playback.                              | packages/replay/src/replay.ts:206 (replayRecording)                  |     2 |     4 | medium   |
| D6  | Gesture-only sampling retains moves from pointers with no matching press.                                | packages/replay/src/recorder.ts:245 (MoveSampler.keeps)              |     2 |     4 | medium   |
| D7  | Pen hover moves lose their pen identity and replay as mouse input.                                       | packages/replay/src/recorder.ts:184 (moveRecordOf)                   |     2 |     4 | medium   |
| D8  | Per-pointer throttle entries persist after touch gestures end.                                           | packages/replay/src/recorder.ts:273 (MoveSampler.track)              |     2 |     3 | low      |
| D9  | Ordinary pointer moves replay as primary-button transitions.                                             | packages/replay/src/replay.ts:72 (buildPointerEvent)                 |     2 |     4 | medium   |
| D10 | Replay promotes a secondary touch to primary after the original primary touch lifts.                     | packages/replay/src/replay.ts:97 (HeldPresses.isPrimary)             |     2 |     4 | medium   |
| D11 | Realtime replay skips the recorded delay before the first event.                                         | packages/replay/src/replay.ts:198 (replayRecording)                  |     2 |     2 | medium   |
| D12 | Case-insensitive shortcut matching can let the recording shortcut leak into the recording.               | packages/replay/src/session.ts:60 (createRecordingSession)           |     2 |     4 | medium   |
| D13 | Holding the recording shortcut repeatedly starts and stops recording.                                    | packages/replay/src/canvas.ts:45 (createRecordAction)                |     2 |     2 | medium   |
| D14 | Repeated play requests can open additional pickers while the first picker is pending.                    | packages/replay/src/session.ts:110 (play)                            |     2 |     3 | medium   |
| D15 | A picker request can survive detachment and start playback on a newer attachment.                        | packages/replay/src/session.ts:111 (play)                            |     2 |     4 | medium   |
| D16 | Tearing down an older attachment can stop and detach a newer attachment.                                 | packages/replay/src/session.ts:66 (attach)                           |     2 |     4 | medium   |
| D17 | AltGr keystrokes replay as Ctrl+Alt shortcuts.                                                           | packages/replay/src/replay.ts:146 (buildKeyboardEvent)               |     2 |     3 | medium   |
| D18 | A held shortcut's release can go unrecorded when focus moves into a field.                               | packages/replay/src/recorder.ts:351 (createInputRecorder, handleKey) |     2 |     4 | medium   |
| D19 | Releasing a pointer outside a surface that did not capture it leaves the recorder tracking a stale drag. | packages/replay/src/recorder.ts:371 (createInputRecorder, start)     |     2 |     4 | medium   |
| D20 | Replay can stay pending indefinitely after abort during baseline preparation.                            | packages/replay/src/replay.ts:183 (replayRecording)                  |     2 |     3 | medium   |
| D21 | Invalid event fields can pass validation and silently replay as different input.                         | packages/replay/src/recordingIO.ts:18 (isRecordedEvent)              |     2 |     4 | medium   |
| D22 | Legacy key releases with a case change cause an extra synthetic keyup.                                   | packages/replay/src/replay.ts:121 (HeldKeys.track)                   |     2 |     1 | low      |
| D23 | Realtime playback drifts as event handler time accumulates in the replay schedule.                       | packages/replay/src/replay.ts:200 (replayRecording)                  |     2 |     2 | medium   |
| D24 | Chord transitions are recorded in the events-only profile.                                               | packages/replay/src/recorder.ts:338 (createInputRecorder)            |     3 |     2 | low      |
| D25 | A drag cancelled with Escape can replay as a commit.                                                     | packages/replay/src/recorder.ts:373 (createInputRecorder)            |     3 |     1 | high     |
| D26 | The recorder omits shortcuts that are enabled inside text fields.                                        | packages/replay/src/recorder.ts:142 (ownedByFocus)                   |     3 |     3 | medium   |
| D27 | Recording on an iframe canvas misses keyboard events from the iframe's document.                         | packages/replay/src/recorder.ts:373 (createInputRecorder)            |     3 |     1 | medium   |
| D28 | A drag cancelled by window blur can replay as a commit.                                                  | packages/replay/src/recorder.ts:369 (createInputRecorder)            |     3 |     3 | medium   |
| D29 | Stopping the recorder leaves its per-pointer throttle entries in memory.                                 | packages/replay/src/recorder.ts:380 (stop)                           |     4 |     1 | low      |
