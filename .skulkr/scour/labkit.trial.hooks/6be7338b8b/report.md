# labkit.trial.hooks: saturation

Repeated blind reviews of the area `labkit.trial.hooks` (32 files, 2377 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D29 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report labkit.trial.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.01 |    $0.06 |     0.1 |
|   3 | codex  |       11 |   9 |       12 |  10 |   2 |       28.7 |   16.7 |    59.5% | $0.26 |    $0.04 |     2.0 |
|   4 | codex  |       16 |   9 |       21 |  14 |   5 |       35.7 |   14.7 |    37.7% | $0.35 |    $0.04 |     2.3 |
|   5 | codex  |       17 |   4 |       25 |  12 |   6 |       34.6 |    9.6 |    20.4% | $0.42 |    $0.05 |     3.1 |
|   6 | codex  |       15 |   3 |       27 |  12 |   5 |       39.0 |   12.0 |    16.9% | $0.35 |    $0.06 |     2.7 |
|   7 | codex  |        8 |   7 |       34 |  19 |   5 |       64.9 |   30.9 |    25.7% | $0.59 |    $0.06 |     2.7 |
|   8 | codex  |        8 |   4 |       38 |  19 |   9 |       55.5 |   17.5 |    22.0% | $0.45 |    $0.07 |     2.2 |
|   9 | codex  |       10 |   4 |       42 |  20 |   9 |       61.8 |   19.8 |    20.9% | $0.46 |    $0.07 |     2.1 |
|  10 | codex  |        6 |   2 |       44 |  20 |  11 |       60.4 |   16.4 |    19.4% | $0.36 |    $0.08 |     1.6 |
|  11 | codex  |        8 |   2 |       46 |  21 |   9 |       68.3 |   22.3 |    19.3% | $0.45 |    $0.08 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       27.1 |    8.1 |    18.9% |       – |
| all sources | Chao2     |        11 |       46 |       11.0 |   22.3 |    19.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Resize overwrites an edited 3D orbit lens because sitsAt ignores fov/near/far/depth                        | packages/labkit/src/trial/useViewPlacement.ts:30                               |     1 |     5 | medium   |
| D2  | Removing a keyless job capability leaves the old producer running and feeds its items to the no-op reducer | packages/labkit/src/trial/useTrialJob.ts:26 (useTrialJob)                      |     1 |     5 | medium   |
| D3  | A group write equal to stored values can leave auto descendants unpinned.                                  | packages/labkit/src/trial/useConfigWrites.ts:41                                |     2 |     1 | medium   |
| D4  | Layer list displays a different stacking order from the canvas                                             | packages/labkit/src/trial/useTrialLayers.ts:74 (useTrialLayers)                |     3 |     2 | medium   |
| D5  | Pending marks can be saved into newly selected annotation storage                                          | packages/labkit/src/trial/useTrialMarks.ts:183 (useSavedMarks)                 |     3 |     1 | medium   |
| D6  | A changed final slider value leaves the settled edit eligible for coalescing                               | packages/labkit/src/trial/useTrialWrites.ts:193 (useTrialWrites)               |     3 |     4 | medium   |
| D7  | Shared settings can drop a write back to the previous value in the same turn                               | packages/labkit/src/trial/useTrialWrites.ts:130 (useTrialWrites)               |     3 |     4 | medium   |
| D8  | Returning a config gesture to its starting value can undo a different entry                                | packages/labkit/src/trial/useWriteGestures.ts:92 (takeBackIfUnchanged)         |     3 |     2 | medium   |
| D9  | Reconfiguring a WebGPU canvas leaves it registered with its former device                                  | packages/labkit/src/trial/watch3d.ts:148 (installGpuDepthWatch)                |     3 |     4 | low      |
| D10 | Re-enabling the same custom mark storage can load an obsolete document                                     | packages/labkit/src/trial/useKeptMarks.ts:22 (useKeptMarks)                    |     3 |     2 | medium   |
| D11 | The missing-orbit indicator stays on after a conditional 3D view disappears                                | packages/labkit/src/trial/useOrbitView.tsx:70 (TrialOrbitProvider)             |     3 |     4 | low      |
| D12 | Hiding all sidebar sections leaves a button that opens an empty dialog                                     | packages/labkit/src/trial/useTrialContributions.ts:52 (useTrialContributions)  |     3 |     4 | low      |
| D13 | A synchronous marks-storage failure escapes the load error handler.                                        | packages/labkit/src/trial/useKeptMarks.ts:27 (useKeptMarks)                    |     4 |     3 | medium   |
| D14 | Removing custom annotation storage retains its marks in the trial's record-backed store.                   | packages/labkit/src/trial/useTrialMarks.ts:87 (useTrialMarks)                  |     4 |     3 | medium   |
| D15 | Undoing the first edit to an inherited setting restores undefined instead of its effective default.        | packages/labkit/src/trial/useTrialWrites.ts:129 (useTrialWrites)               |     4 |     1 | medium   |
| D16 | Reordering layers can move an unrelated always-on layer in the canvas.                                     | packages/labkit/src/trial/useTrialLayers.ts:76 (useTrialLayers)                |     4 |     2 | medium   |
| D17 | Reset leaves a size-dependent camera unplaced when the viewport size stays the same.                       | packages/labkit/src/trial/useViewPlacement.ts:106 (useViewPlacement)           |     4 |     3 | medium   |
| D18 | A depth-tested pipeline flags unrelated WebGPU canvases on the same device.                                | packages/labkit/src/trial/watch3d.ts:169 (installGpuDepthWatch)                |     4 |     1 | low      |
| D19 | A renderer can trigger the missing-camera badge in a separate lab.                                         | packages/labkit/src/trial/watch3d.ts:27 (findTrial)                            |     4 |     1 | low      |
| D20 | A trial without a camera exposes zoom controls that modify unused view data.                               | packages/labkit/src/trial/useTrialCamera.tsx:172 (useTrialCamera)              |     4 |     2 | medium   |
| D21 | A config draft can miss its first undo snapshot after Reset.                                               | packages/labkit/src/trial/useTrialSnapshot.ts:67 (useTrialSnapshot)            |     4 |     1 | medium   |
| D22 | A renderer attached through an out-of-trial container can miss its warning.                                | packages/labkit/src/trial/watch3d.ts:20 (findTrial)                            |     5 |     1 | low      |
| D23 | Failed async WebGPU pipelines still mark a device as depth-tested.                                         | packages/labkit/src/trial/watch3d.ts:168 (installGpuDepthWatch)                |     5 |     1 | low      |
| D24 | Same-millisecond instrument edits can leave annotation redo available.                                     | packages/labkit/src/trial/useTrialUndo.ts:59 (useCrossRedo)                    |     5 |     1 | medium   |
| D25 | A removed instrument tool can stay selected.                                                               | packages/labkit/src/trial/useTrialTool.ts:28 (useTrialTool)                    |     5 |     1 | medium   |
| D26 | A failed saved-history restore can take down the live trial.                                               | packages/labkit/src/trial/useRestoredHistory.ts:48 (useRestoredHistory)        |     6 |     1 | medium   |
| D27 | Returning a config drag to its starting value can erase preexisting redo history.                          | packages/labkit/src/trial/useWriteGestures.ts:76 (useWriteGestures)            |     6 |     2 | medium   |
| D28 | Redo immediately after Undo can miss the mark that was just undone.                                        | packages/labkit/src/trial/useTrialUndo.ts:24 (useTrialUndo)                    |     6 |     1 | medium   |
| D29 | A shared setting drag can split into multiple undo steps                                                   | packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)                 |     7 |     5 | medium   |
| D30 | Shared setting writes skip the instrument's config-change callback                                         | packages/labkit/src/trial/useConfigWrites.ts:138 (useConfigWrites)             |     7 |     5 | medium   |
| D31 | A replacement instrument inherits the previous instrument's missing-camera warning                         | packages/labkit/src/trial/useOrbitView.tsx:96 (TrialOrbitProvider)             |     7 |     3 | low      |
| D32 | Shared setting reads can retain a superseded write after the values commit                                 | packages/labkit/src/trial/useOverWrites.ts:44 (useOverWrites)                  |     7 |     3 | medium   |
| D33 | WebGPU camera detection loses render-pass attachments supplied by an iterator                              | packages/labkit/src/trial/watch3d.ts:230 (installGpuDepthWatch)                |     7 |     2 | low      |
| D34 | Settling an interrupted config draft also closes the new gesture                                           | packages/labkit/src/trial/writeGesture.ts:36 (settledGesture)                  |     7 |     1 | low      |
| D35 | The zoom controls and an orbit instrument disagree after its distance limit changes                        | packages/labkit/src/trial/useTrialChromeContext.ts:147 (useTrialChromeContext) |     7 |     1 | medium   |
| D36 | Leaving presentation can undo a camera reset                                                               | packages/labkit/src/trial/useViewPlacement.ts:96 (useViewPlacement)            |     8 |     2 | medium   |
| D37 | A canvas can spend its only depth report on a trial with no watcher                                        | packages/labkit/src/trial/watch3d.ts:79 (depthFound)                           |     8 |     1 | low      |
| D38 | Returning to a storage while a replacement is loading can reopen stale marks                               | packages/labkit/src/trial/useKeptMarks.ts:22 (useKeptMarks)                    |     8 |     2 | medium   |
| D39 | A removed tool can remain selected after an instrument update                                              | packages/labkit/src/trial/useTrialTool.ts:28 (useTrialTool)                    |     8 |     3 | medium   |
| D40 | Two trials writing the same preference in one event capture the same starting value                        | packages/labkit/src/trial/useOverWrites.ts:38 (useOverWrites)                  |     9 |     1 | medium   |
| D41 | Returning a shared preference drag to its original value leaves an empty undo step                         | packages/labkit/src/trial/useConfigWrites.ts:91 (useOverWrite)                 |     9 |     2 | low      |
| D42 | A canvas already reported in one trial cannot be detected after moving to another trial                    | packages/labkit/src/trial/watch3d.ts:73 (depthFound)                           |     9 |     3 | low      |
| D43 | A new edit with the same history stamp leaves mark redo available                                          | packages/labkit/src/trial/useTrialUndo.ts:50 (isNewChange)                     |     9 |     1 | low      |
| D44 | A shared config setter that keeps the old value leaves a false pending value                               | packages/labkit/src/trial/useOverWrites.ts:47 (useOverWrites)                  |    10 |     1 | medium   |
| D45 | Reattaching a saved trial history to an independent lab can leave it empty                                 | packages/labkit/src/trial/useRestoredHistory.ts:58 (useRestoredHistory)        |    10 |     1 | low      |
| D46 | An identity state updater creates an undo entry and clears redo                                            | packages/labkit/src/trial/useStateWrites.ts:40 (setState)                      |    11 |     1 | medium   |
| D47 | A replaced job can still fold results into the replacement instrument's state                              | packages/labkit/src/trial/useTrialJob.ts:26 (useTrialJob)                      |    11 |     1 | medium   |
