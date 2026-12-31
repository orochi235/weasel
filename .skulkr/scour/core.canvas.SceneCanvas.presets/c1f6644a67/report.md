# core.canvas.SceneCanvas.presets: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.presets` (19 files, 1032 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr ledger report core.canvas.SceneCanvas.presets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.02 |    $1.02 |     2.1 |
|   2 | claude |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.55 |    $1.57 |     1.3 |
|   3 | claude |        1 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.50 |    $1.03 |     1.2 |
|   4 | claude |        0 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    20.0% | $0.55 |    $1.31 |     1.8 |
|   5 | claude |        0 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    22.2% | $0.34 |    $1.48 |     1.1 |
|   6 | codex  |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    41.7% | $0.22 |    $1.06 |     0.1 |
|   7 | codex  |        1 |   1 |        4 |   3 |   1 |        5.3 |    1.3 |    54.0% | $0.14 |    $0.83 |     0.1 |
|   8 | codex  |        2 |   2 |        6 |   5 |   1 |       10.4 |    4.4 |    67.6% | $0.17 |    $0.58 |     0.2 |
|   9 | codex  |        8 |   6 |       12 |   9 |   3 |       24.0 |   12.0 |    55.4% | $0.75 |    $0.35 |     3.9 |
|  10 | codex  |        7 |   2 |       14 |   8 |   4 |       21.2 |    7.2 |    32.7% | $0.45 |    $0.33 |     2.1 |
|  11 | codex  |       12 |   4 |       18 |   9 |   4 |       27.2 |    9.2 |    24.3% | $0.66 |    $0.30 |     3.5 |
|  12 | codex  |        5 |   1 |       19 |  10 |   3 |       34.3 |   15.3 |    24.3% | $0.49 |    $0.31 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       15 |       24.8 |    9.8 |    18.0% |       – |
| all sources    | Chao2     |        34 |       24 |       12.0 |   29.0 |    54.7% |       – |
| claude × codex | Chapman   |         – |       19 |       53.0 |   34.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                 | where                                                                                                                                          | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A preset that offers a tool id from its `build` and lists a different tool of that id in its own `tools` throws against itself                                                                         | packages/core/src/canvas/SceneCanvas/presetBuild.ts:131 (usePresetBuilds), packages/core/src/canvas/SceneCanvas/presetMerge.ts:37 (mergeByKey) |     1 |      2 |     0 | low      |
| D2  | SceneCanvasProps.routing doc says an empty list routes every hit as 'unknown', but routing entries from presets still classify hits                                                                    | packages/core/src/canvas/SceneCanvas/props.ts:142 (SceneCanvasProps.routing doc)                                                               |     3 |      1 |     0 | low      |
| D3  | Point tolerance for sheared copies ignores the axis cross term, so near-edge picks are wrongly missed or accepted                                                                                      | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:61 (inCopy)                                                                            |     6 |      0 |     1 | low      |
| D4  | Scene prop type makes systemLayers optional, so a snapshot missing it type-checks but loadScene rejects it at runtime                                                                                  | packages/core/src/canvas/SceneCanvas/sceneProps.ts:19                                                                                          |     7 |      0 |     1 | low      |
| D5  | A preset refinement cycle with conflicting layer-key values crashes key merging by dereferencing an undefined top provider instead of rejecting the cycle with the preset IDs                          | packages/core/src/canvas/SceneCanvas/presetMerge.ts:47                                                                                         |     – |      0 |     0 | medium   |
| D6  | Copy picking measures tolerance with a scalar scale, so an anisotropic copy transform rejects ink visibly within the screen grab band                                                                  | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:54                                                                                     |     – |      0 |     0 | medium   |
| D7  | Toggling any one preset re-runs every preset's build, breaking build's once-per-canvas-and-preset contract                                                                                             | packages/core/src/canvas/SceneCanvas/presetBuild.ts:125 (usePresetBuilds, second useMemo)                                                      |     – |      0 |     0 | –        |
| D8  | useStableToolOptions content key collides for strings containing its separators, so stale tool options are kept                                                                                        | packages/core/src/canvas/SceneCanvas/presetBuild.ts:141 (contentKeyOf)                                                                         |     – |      0 |     0 | –        |
| D9  | A singular copy matrix makes the pick query's tolerance (slop) Infinity or NaN                                                                                                                         | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:59 (bareQuery.inCopy)                                                                  |     – |      0 |     0 | –        |
| D10 | A preset install that throws on a later painter conflict leaves the painters it already registered in the shared scene registry, because cleanup is returned only after the whole map completes        | packages/core/src/canvas/SceneCanvas/presetTraits.ts:125 (usePresetShapes)                                                                     |     8 |      0 |     5 | medium   |
| D11 | Picking near a sheared copy misses clicks within the pixel tolerance of its visible edge, because inCopy reduces the copy-to-screen transform to two axis lengths and drops the angle between the axes | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:60 (inCopy)                                                                            |     8 |      0 |     5 | medium   |
| D12 | Replacing a preset build retains every previous build and its output                                                                                                                                   | packages/core/src/canvas/SceneCanvas/presetBuild.ts:90 (usePresetBuilds)                                                                       |     9 |      0 |     4 | medium   |
| D13 | Shift-click ranges in a secondary view select layers hidden in that view                                                                                                                               | packages/core/src/canvas/SceneCanvas/presetBuild.ts:29 (CanvasPickers.between)                                                                 |     9 |      0 |     1 | medium   |
| D14 | A combined zoom and pan uses the previous zoom to enforce the content margin                                                                                                                           | packages/core/src/canvas/SceneCanvas/sceneViewBounds.ts:44 (sceneViewBounds)                                                                   |     9 |      0 |     3 | medium   |
| D15 | Unsupported imported snapshots are treated as live scenes                                                                                                                                              | packages/core/src/canvas/SceneCanvas/sceneProps.ts:19 (SceneCanvasSceneProps)                                                                  |     9 |      0 |     2 | low      |
| D16 | A derived mark with its own rotation misses presses on its painted path                                                                                                                                | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:39 (scenePointQuery.hits)                                                              |     9 |      0 |     2 | medium   |
| D17 | An impossible preset refinement is silently accepted when an include closes the cycle                                                                                                                  | packages/core/src/canvas/SceneCanvas/presetOrder.ts:39 (orderPresets.place)                                                                    |     9 |      0 |     3 | medium   |
| D18 | The selectTool.pickBest callback can select a node outside the hit set                                                                                                                                 | packages/core/src/canvas/SceneCanvas/selectToolProps.ts:19 (SceneCanvasSelectTool)                                                             |    10 |      0 |     3 | low      |
| D19 | SceneCanvas props export SceneCanvasLongPress twice                                                                                                                                                    | packages/core/src/canvas/SceneCanvas/props.ts:16 (module exports)                                                                              |    10 |      0 |     1 | medium   |
| D20 | Preset builds run against the previous render's canvas values                                                                                                                                          | packages/core/src/canvas/SceneCanvas/presetBuild.ts:137 (usePresetBuilds)                                                                      |    11 |      0 |     1 | medium   |
| D21 | Two presets sharing a build function can conceal a conflicting tool offer                                                                                                                              | packages/core/src/canvas/SceneCanvas/presetBuild.ts:138 (usePresetBuilds)                                                                      |    11 |      0 |     1 | medium   |
| D22 | Preset components publish insert dependencies for the previous scene                                                                                                                                   | packages/core/src/canvas/SceneCanvas/presetBuild.ts:105 (usePresetBuilds)                                                                      |    11 |      0 |     1 | high     |
| D23 | The inherited drawnNow prop overrides the root view alone                                                                                                                                              | packages/core/src/canvas/SceneCanvas/props.ts:78 (SceneCanvasProps)                                                                            |    11 |      0 |     1 | low      |
| D24 | The features prop doc describes the view preset as required for navigation even though the hand tool works without it                                                                                  | packages/core/src/canvas/SceneCanvas/props.ts:191 (SceneCanvasProps.features)                                                                  |    12 |      0 |     1 | low      |
