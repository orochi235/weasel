# apps.draw.src.recording: saturation

Repeated blind reviews of the area `apps.draw.src.recording` (4 files, 968 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.35, over the limit of $0.34 (4× the $0.09 going rate). The next defect should cost about $0.35. `skulkr scour report apps.draw.src.recording` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.90 |    $0.90 |     1.5 |
|   2 | claude |        5 |   4 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $0.51 |    $0.28 |     1.4 |
|   3 | claude |        7 |   3 |        8 |   4 |   3 |        9.8 |    1.8 |    17.6% | $0.62 |    $0.25 |     1.9 |
|   4 | claude |        2 |   0 |        8 |   4 |   2 |       11.0 |    3.0 |    20.0% | $0.52 |    $0.32 |     1.3 |
|   5 | claude |        6 |   2 |       10 |   4 |   3 |       12.1 |    2.1 |    13.9% | $0.67 |    $0.32 |     2.0 |
|   6 | codex  |        0 |   0 |       10 |   4 |   3 |       12.2 |    2.2 |    14.7% | $0.22 |    $0.34 |     0.1 |
|   7 | codex  |        1 |   1 |       11 |   5 |   3 |       14.6 |    3.6 |    18.9% | $0.22 |    $0.33 |     0.1 |
|   8 | codex  |        1 |   0 |       11 |   4 |   4 |       12.8 |    1.8 |    13.5% | $0.14 |    $0.34 |     0.1 |
|   9 | codex  |        4 |   4 |       15 |   8 |   4 |       22.1 |    7.1 |    26.3% | $0.42 |    $0.28 |     1.7 |
|  10 | codex  |        4 |   2 |       17 |   8 |   6 |       21.8 |    4.8 |    22.1% | $0.36 |    $0.27 |     1.6 |
|  11 | codex  |        4 |   3 |       20 |  11 |   5 |       31.0 |   11.0 |    28.8% | $0.39 |    $0.25 |     1.6 |
|  12 | codex  |        3 |   1 |       21 |  11 |   6 |       30.2 |    9.2 |    26.3% | $0.52 |    $0.26 |     2.3 |
|  13 | codex  |        3 |   0 |       21 |   9 |   8 |       25.7 |    4.7 |    19.1% | $0.45 |    $0.28 |     2.2 |
|  14 | codex  |        9 |   9 |       30 |  18 |   8 |       48.8 |   18.8 |    33.7% | $0.64 |    $0.22 |     3.2 |
|  15 | codex  |        8 |   1 |       31 |  12 |  15 |       35.5 |    4.5 |    17.6% | $0.72 |    $0.24 |     3.9 |
|  16 | codex  |       11 |   4 |       35 |  15 |  10 |       45.5 |   10.5 |    20.0% | $0.55 |    $0.22 |     3.2 |
|  17 | codex  |        6 |   0 |       35 |  14 |  11 |       43.4 |    8.4 |    17.0% | $0.55 |    $0.24 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       14 |       17.1 |    3.1 |    10.5% |       – |
| all sources    | Chao2     |        18 |       36 |       17.0 |  249.0 |    87.4% |       – |
| claude × codex | Chapman   |         – |       35 |      285.0 |  250.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                              | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Reload migration wraps the current inherit sentinel fill/stroke as a literal solid color, so children stop inheriting from their parent | apps/draw/src/persistence.ts:52                                                    |     – |      0 |     0 | medium   |
| D2  | play() starts a replay over a recording that began while the file picker was open                                                       | apps/draw/src/recording/session.ts:94 (createRecordingSession → play)              |     1 |      4 |     0 | low      |
| D3  | Recorder drops a wheel event's deltaMode, so line- or page-mode wheels replay at the wrong magnitude                                    | apps/draw/src/recorder.ts:239 (handleWheel)                                        |     2 |      2 |     0 | medium   |
| D4  | Recorder drops stylus pressure and tilt, so a pen-drawn stroke replays at default pressure                                              | apps/draw/src/recorder.ts:220 (handlePointer)                                      |     2 |      3 |     0 | low      |
| D5  | stop() on an idle recorder returns the previous recording's scene, viewport and profile                                                 | apps/draw/src/recorder.ts:296 (stop)                                               |     2 |      2 |     0 | low      |
| D6  | A snapshotScene that throws leaves the recorder active with no listeners attached                                                       | apps/draw/src/recorder.ts:274 (start)                                              |     2 |      4 |     0 | medium   |
| D7  | Every event's t includes the time the baseline snapshot took, so replay timing is offset                                                | apps/draw/src/recorder.ts:258 (createRecorder → start)                             |     3 |      1 |     0 | low      |
| D8  | Pointermove events drop button/buttons, so chorded presses mid-drag are lost on replay                                                  | apps/draw/src/recorder.ts:204 (handlePointer, pointermove branch)                  |     3 |      1 |     0 | low      |
| D9  | migrateLegacyPaint deletes every strokeWidth key at any depth, including non-legacy ones                                                | apps/draw/src/persistence.ts:68 (migrateLegacyPaint)                               |     3 |      2 |     0 | low      |
| D10 | Stopping a replay mid-gesture via abort leaves the replayed pointer press held down on the canvas                                       | apps/draw/src/recording/session.ts:81 (play, replay.abort() path; teardown at :58) |     5 |      1 |     0 | medium   |
| D11 | Key listeners on document record keys typed into app chrome, which then replay onto the canvas                                          | apps/draw/src/recorder.ts:286 (start) with :240 (handleKey)                        |     5 |      1 |     0 | medium   |
| D12 | Unparseable legacy preferences blob is deleted after store flush though nothing was imported, losing the legacy settings                | apps/draw/src/prefs.ts:302 (legacy preference import)                              |     7 |      0 |     2 | low      |
| D13 | The recording preference says it drops every pointer move even though button-changing moves are kept                                    | apps/draw/src/prefs.ts:201 (PREFS)                                                 |     9 |      0 |     5 | low      |
| D14 | WeaselDraw's lasso mode has no preference record                                                                                        | apps/draw/src/prefs.ts:63 (DRAW_OPTIONED_TOOLS)                                    |     9 |      0 |     2 | medium   |
| D15 | The recording preference promises keyboard capture for input the recorder filters out                                                   | apps/draw/src/prefs.ts:203 (PREFS)                                                 |     9 |      0 |     1 | low      |
| D16 | Replay cleanup cannot restore a target that started with no active tool                                                                 | apps/draw/src/recording/baseline.ts:64 (baselineOf)                                |     9 |      0 |     2 | low      |
| D17 | The legacy preference import is skipped when localStorage is inaccessible at startup                                                    | apps/draw/src/prefs.ts:267 (importLegacyPrefs)                                     |    10 |      0 |     1 | low      |
| D18 | Replay can leave the recorded drawing open when it ends in an edit mode                                                                 | apps/draw/src/recording/baseline.ts:66 (baselineOf)                                |    10 |      0 |     2 | medium   |
| D19 | Replay starts with the current selection instead of the recorded selection                                                              | apps/draw/src/recording/baseline.ts:42 (baselineOf)                                |    11 |      0 |     2 | medium   |
| D20 | Finishing a replay can lose the selection the user had before Play                                                                      | apps/draw/src/recording/baseline.ts:64 (baselineOf)                                |    11 |      0 |     1 | low      |
| D21 | Polygon replay uses the side count set at Play time instead of the recorded one                                                         | apps/draw/src/recording/baseline.ts:42 (baselineOf)                                |    11 |      0 |     1 | medium   |
| D22 | Switching tools during baseline application moves the camera off the saved view                                                         | apps/draw/src/recording/baseline.ts:53 (baselineOf.apply)                          |    12 |      0 |     1 | medium   |
| D23 | Replay preferences incorrectly say Undo history is lost                                                                                 | apps/draw/src/prefs.ts:219 (PREFS.recording.afterPlay)                             |    14 |      0 |     4 | low      |
| D24 | A recorded Undo cannot reach edits made before Record, so it does nothing or diverges on replay                                         | apps/draw/src/recording/baseline.ts:114 (baselineOf)                               |    14 |      0 |     4 | medium   |
| D25 | Replay inherits or loses the entered group that governs picking and insertion                                                           | apps/draw/src/recording/editorTarget.ts:30 (editorRecordingParts)                  |    14 |      0 |     3 | medium   |
| D26 | Playing over Path Edit resets what Discard can take back                                                                                | apps/draw/src/recording/baseline.ts:128 (baselineOf.restore)                       |    14 |      0 |     2 | medium   |
| D27 | Replay opens Path Edit without the recorded anchor selection                                                                            | apps/draw/src/recording/editorTarget.ts:39 (editorRecordingParts)                  |    14 |      0 |     4 | medium   |
| D28 | Replay draws under the current symmetry session instead of the recorded one                                                             | apps/draw/src/recording/baseline.ts:114 (baselineOf.snapshot)                      |    14 |      0 |     2 | medium   |
| D29 | A drawing gesture can snap to a different position during replay                                                                        | apps/draw/src/recording/baseline.ts:114 (baselineOf.snapshot)                      |    14 |      0 |     4 | medium   |
| D30 | A rejected recording baseline can discard a pending SVG import                                                                          | apps/draw/src/recording/baseline.ts:152 (baselineOf.restore)                       |    14 |      0 |     2 | low      |
| D31 | Leaving a recorded Path Edit session restores the playback tool instead of the recorded tool                                            | apps/draw/src/recording/baseline.ts:80 (apply)                                     |    14 |      0 |     4 | medium   |
| D32 | Replaying an older recording exits the current mode, despite the baseline's compatibility rule for recordings that predate the field    | apps/draw/src/recording/baseline.ts:76 (apply)                                     |    15 |      0 |     1 | low      |
| D33 | Playback replaces the tool that leaving the user's own restored Path Edit session returns to                                            | apps/draw/src/recording/baseline.ts:130 (baselineOf)                               |    16 |      0 |     1 | medium   |
| D34 | Restoring the editor after replay drops undoable ruler guide changes                                                                    | apps/draw/src/recording/editorTarget.ts:55 (editorRecordingParts)                  |    16 |      0 |     1 | medium   |
| D35 | The default restore policy leaves guides made by the replay behind                                                                      | apps/draw/src/recording/baseline.ts:137 (baselineOf)                               |    16 |      0 |     1 | medium   |
| D36 | The "All of it" recording preference still drops ordinary pointer moves                                                                 | apps/draw/src/prefs.ts:208 (PREFS)                                                 |    16 |      0 |     1 | low      |
