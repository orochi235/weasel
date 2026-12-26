# apps.guide-stoat.src.steps.part4_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part4_2` (20 files, 1332 lines) at the frozen commit
`2fdcc29f02`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.38, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.38. `skulkr scour report apps.guide-stoat.src.steps.part4_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.66 |    $0.07 |     3.5 |
|   2 | codex  |        5 |   2 |       11 |   8 |   3 |       16.3 |    5.3 |    32.7% | $0.58 |    $0.11 |     2.7 |
|   3 | codex  |        6 |   2 |       13 |   8 |   3 |       20.1 |    7.1 |    29.1% | $0.61 |    $0.14 |     3.3 |
|   4 | codex  |        4 |   0 |       13 |   7 |   2 |       22.2 |    9.2 |    24.5% | $0.49 |    $0.18 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       13 |       22.2 |    9.2 |    24.5% |       – |
| all sources | Chao2     |         4 |       13 |        4.0 |    9.2 |    24.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The player switch leaves history editing enabled                                                           | apps/guide-stoat/src/steps/48-feature/Feature.tsx:74 (FeatureApp)                      |     – |     0 | medium   |
| D2  | The registry reports inactive tool bindings as live                                                        | apps/guide-stoat/src/steps/49-registry/reflect.ts:114 (useRegistryRows)                |     – |     0 | low      |
| D3  | Replay loses the history that recorded Undo needs                                                          | apps/guide-stoat/src/steps/50-replay/baseline.ts:36 (restoreBaseline)                  |     – |     0 | medium   |
| D4  | Replay uses the selection left over from the end of recording                                              | apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)                       |     – |     0 | medium   |
| D5  | Replay interprets a recorded drag with the currently active tool                                           | apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)                       |     – |     0 | medium   |
| D6  | Aborting replay leaves its wait-for-paint subscription attached                                            | apps/guide-stoat/src/steps/50-replay/baseline.ts:20 (nextPaint)                        |     – |     0 | low      |
| D7  | A new recording initially displays the previous recording's event count                                    | apps/guide-stoat/src/steps/50-replay/recording.ts:67 (createRecorder)                  |     – |     0 | low      |
| D8  | The viewer omits the zoom modifier used on Windows and Linux                                               | apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:44 (ViewerApp)                         |     – |     0 | low      |
| D9  | The registry inspector can leave the canvas no width                                                       | apps/guide-stoat/src/steps/49-registry/Registry.tsx:25 (RegistryApp)                   |     – |     0 | medium   |
| D10 | History changes made through the panel disappear from a recording                                          | apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)                        |     – |     0 | medium   |
| D11 | Replacing ReplayApp's scene leaves the recorder on the old document                                        | apps/guide-stoat/src/steps/50-replay/Replay.tsx:64 (ReplayApp)                         |     – |     0 | low      |
| D12 | Replaying a label edit loses the typed text                                                                | apps/guide-stoat/src/steps/50-replay/Replay.tsx:108 (ReplayApp)                        |     1 |     3 | medium   |
| D13 | Live canvas edits during a replay change the document underneath it                                        | apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)                        |     1 |     4 | medium   |
| D14 | The feature palette hides the player's only tool                                                           | apps/guide-stoat/src/steps/48-feature/Feature.tsx:34 (PALETTE)                         |     1 |     1 | medium   |
| D15 | The runtime preset requires authoring packages in a standalone player                                      | apps/guide-stoat/src/steps/48-feature/runtime.ts:2 (stoatRuntime)                      |     1 |     1 | medium   |
| D16 | Replay restores the document but loses the entered group                                                   | apps/guide-stoat/src/steps/50-replay/baseline.ts:31 (baselineOf)                       |     1 |     3 | medium   |
| D17 | Frame-per-event replay can turn separate clicks into a double-click                                        | apps/guide-stoat/src/steps/50-replay/recording.ts:81 (createRecorder.replay)           |     1 |     3 | medium   |
| D18 | Replay drops a paste that inserted content during recording                                                | apps/guide-stoat/src/steps/50-replay/recording.ts:35 (createRecorder)                  |     1 |     2 | medium   |
| D19 | The registry canvas opens context menus without rendering them                                             | apps/guide-stoat/src/steps/49-registry/Registry.tsx:64 (RegistryApp)                   |     1 |     1 | medium   |
| D20 | The viewer installs the editing package through its icon table                                             | apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:8 (Viewer)                             |     1 |     1 | low      |
| D21 | The Actions tab omits root registrations shadowed by the canvas                                            | apps/guide-stoat/src/steps/49-registry/reflect.ts:53 (actionRow)                       |     2 |     2 | low      |
| D22 | Registry tabs overflow the inspector in a phone-width frame                                                | apps/guide-stoat/src/steps/49-registry/Registry.css:55 (.registry-side .registry-tabs) |     2 |     1 | low      |
| D23 | Transform Again replays with the most recent transform instead of the one in effect when recording started | apps/guide-stoat/src/steps/50-replay/baseline.ts:32 (baselineOf)                       |     3 |     1 | medium   |
| D24 | Center snapping treats the middle of a multi-selection as a box center                                     | apps/guide-stoat/src/steps/48-feature/centers.ts:18 (BOX_CENTERS.collect)              |     3 |     1 | low      |
