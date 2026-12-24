# apps.guide-stoat.src.steps.part2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part2` (49 files, 3180 lines) at the frozen commit
`2a9e52eb17`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr scour report apps.guide-stoat.src.steps.part2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.21 |    $0.02 |     1.4 |
|   2 | codex  |        8 |   1 |       12 |   5 |   7 |       12.9 |    0.9 |     6.9% | $0.42 |    $0.05 |     1.8 |
|   3 | codex  |        9 |   2 |       14 |   6 |   2 |       20.0 |    6.0 |    16.1% | $0.43 |    $0.08 |     1.8 |
|   4 | codex  |       11 |   3 |       17 |   8 |   1 |       27.5 |   10.5 |    18.9% | $0.44 |    $0.09 |     2.0 |
|   5 | codex  |        7 |   0 |       17 |   8 |   0 |       39.4 |   22.4 |    16.2% | $0.40 |    $0.11 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       39.4 |   22.4 |    16.2% |       – |
| all sources | Chao2     |         5 |       17 |        5.0 |   22.4 |    16.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                                         | first | codex | severity |
|-----|-------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The second view runs out of canvas when the split exceeds the available width | apps/guide-stoat/src/steps/37-views/Views.tsx:22 (SPLIT)                      |     1 |     5 | medium   |
| D2  | The right session loses its canvas in a narrow embed                          | apps/guide-stoat/src/steps/38-sessions/Sessions.css:32 (.sessions-pane--left) |     1 |     5 | medium   |
| D3  | The room paints boxes through its floor                                       | apps/guide-stoat/src/steps/45-3d/renderer.ts:94 (createRoomLayer)             |     1 |     5 | medium   |
| D4  | The player switch leaves history editing enabled                              | apps/guide-stoat/src/steps/48-feature/Feature.tsx:74 (FeatureApp)             |     1 |     4 | medium   |
| D5  | The registry reports inactive tool bindings as live                           | apps/guide-stoat/src/steps/49-registry/reflect.ts:114 (useRegistryRows)       |     1 |     1 | low      |
| D6  | Replay loses the history that recorded Undo needs                             | apps/guide-stoat/src/steps/50-replay/baseline.ts:36 (restoreBaseline)         |     1 |     5 | medium   |
| D7  | Replay uses the selection left over from the end of recording                 | apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)              |     1 |     4 | medium   |
| D8  | Replay interprets a recorded drag with the currently active tool              | apps/guide-stoat/src/steps/50-replay/baseline.ts:15 (baselineOf)              |     1 |     4 | medium   |
| D9  | Aborting replay leaves its wait-for-paint subscription attached               | apps/guide-stoat/src/steps/50-replay/baseline.ts:20 (nextPaint)               |     1 |     3 | low      |
| D10 | A new recording initially displays the previous recording's event count       | apps/guide-stoat/src/steps/50-replay/recording.ts:67 (createRecorder)         |     1 |     1 | low      |
| D11 | The viewer omits the zoom modifier used on Windows and Linux                  | apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:44 (ViewerApp)                |     1 |     3 | low      |
| D12 | The registry inspector can leave the canvas no width                          | apps/guide-stoat/src/steps/49-registry/Registry.tsx:25 (RegistryApp)          |     2 |     1 | medium   |
| D13 | Stopping an overshooting spring can put the zoom outside the slider's range   | apps/guide-stoat/src/steps/41-motion/readout.ts:44 (useReadout)               |     3 |     1 | low      |
| D14 | History changes made through the panel disappear from a recording             | apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)               |     3 |     1 | medium   |
| D15 | The Boxes list reports multiple selections as a single-select listbox         | apps/guide-stoat/src/steps/42-scene-motion/BoxList.tsx:29 (BoxList)           |     4 |     1 | low      |
| D16 | The walker opens outside a narrow canvas                                      | apps/guide-stoat/src/steps/43-rig/Walk.tsx:43 (WalkApp)                       |     4 |     1 | medium   |
| D17 | Replacing ReplayApp's scene leaves the recorder on the old document           | apps/guide-stoat/src/steps/50-replay/Replay.tsx:64 (ReplayApp)                |     4 |     1 | low      |
