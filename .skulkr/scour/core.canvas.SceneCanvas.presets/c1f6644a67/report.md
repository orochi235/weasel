# core.canvas.SceneCanvas.presets: saturation

Repeated blind reviews of the area `core.canvas.SceneCanvas.presets` (17 files, 1032 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (11.5%). The next defect should cost about $4.99. `skulkr scour report core.canvas.SceneCanvas.presets` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        4 |        8.0 |    4.0 |    75.0% |       – |
| claude         | Chao2     |        26 |        6 |        6.2 |    0.2 |     2.8% |       – |
| all sources    | Chao2     |        29 |        9 |        7.0 |    2.6 |    11.5% |       – |
| claude × codex | Chapman   |         – |        4 |        8.0 |    4.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                        | where                                                                                                                                          | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A preset that offers a tool id from its `build` and lists a different tool of that id in its own `tools` throws against itself                                                | packages/core/src/canvas/SceneCanvas/presetBuild.ts:131 (usePresetBuilds), packages/core/src/canvas/SceneCanvas/presetMerge.ts:37 (mergeByKey) |     1 |      2 |     0 | low      |
| D2  | SceneCanvasProps.routing doc says an empty list routes every hit as 'unknown', but routing entries from presets still classify hits                                           | packages/core/src/canvas/SceneCanvas/props.ts:142 (SceneCanvasProps.routing doc)                                                               |     3 |      1 |     0 | low      |
| D3  | Point tolerance for sheared copies ignores the axis cross term, so near-edge picks are wrongly missed or accepted                                                             | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:61 (inCopy)                                                                            |     6 |      0 |     1 | low      |
| D4  | Scene prop type makes systemLayers optional, so a snapshot missing it type-checks but loadScene rejects it at runtime                                                         | packages/core/src/canvas/SceneCanvas/sceneProps.ts:19                                                                                          |     7 |      0 |     1 | low      |
| D5  | A preset refinement cycle with conflicting layer-key values crashes key merging by dereferencing an undefined top provider instead of rejecting the cycle with the preset IDs | packages/core/src/canvas/SceneCanvas/presetMerge.ts:47                                                                                         |     – |      0 |     0 | medium   |
| D6  | Copy picking measures tolerance with a scalar scale, so an anisotropic copy transform rejects ink visibly within the screen grab band                                         | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:54                                                                                     |     – |      0 |     0 | medium   |
| D7  | Toggling any one preset re-runs every preset's build, breaking build's once-per-canvas-and-preset contract                                                                    | packages/core/src/canvas/SceneCanvas/presetBuild.ts:125 (usePresetBuilds, second useMemo)                                                      |     – |      0 |     0 | –        |
| D8  | useStableToolOptions content key collides for strings containing its separators, so stale tool options are kept                                                               | packages/core/src/canvas/SceneCanvas/presetBuild.ts:141 (contentKeyOf)                                                                         |     – |      0 |     0 | –        |
| D9  | A singular copy matrix makes the pick query's tolerance (slop) Infinity or NaN                                                                                                | packages/core/src/canvas/SceneCanvas/scenePointQuery.ts:59 (bareQuery.inCopy)                                                                  |     – |      0 |     0 | –        |
