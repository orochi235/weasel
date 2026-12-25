# ui-canvas.panels: saturation

Repeated blind reviews of the area `ui-canvas.panels` (25 files, 1189 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report ui-canvas.panels` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.47 |    $0.07 |     2.4 |
|   3 | codex  |        5 |   1 |       10 |   6 |   4 |       13.0 |    3.0 |    25.7% | $0.43 |    $0.11 |     1.9 |
|   4 | codex  |        7 |   2 |       12 |   6 |   3 |       16.5 |    4.5 |    21.4% | $0.42 |    $0.12 |     1.9 |
|   5 | codex  |        7 |   2 |       14 |   7 |   3 |       20.5 |    6.5 |    20.6% | $0.32 |    $0.13 |     1.3 |
|   6 | codex  |        8 |   3 |       17 |   9 |   3 |       28.3 |   11.3 |    22.1% | $0.44 |    $0.13 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       18 |       32.3 |   14.3 |    24.6% |       – |
| all sources | Chao2     |         7 |       18 |        6.0 |   14.3 |    24.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                         | where                                                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Declined table edits keep their proposed chart snapshots in `pending`, which grows while the host keeps the same `data` object | packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:39                                                |     – |     0 | low      |
| D2  | Rejected plot table edits retain proposed data snapshots, which accumulate while the host keeps the same `data` reference      | packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:39                                                |     1 |     1 | –        |
| D3  | Failed chart edits reappear after returning to the same chart snapshot                                                         | packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:25 (PlotDataPanel)                        |     2 |     5 | low      |
| D4  | A rejected grid cell edit can put its error out of sight                                                                       | packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:36 (PlotTableView)                        |     2 |     1 | medium   |
| D5  | Moving a Gantt task to another section transfers its row identity to the next task                                             | packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:36 (PlotTableView)                        |     2 |     2 | medium   |
| D6  | Gradient drags change world-anchored paint into node-relative paint                                                            | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:89 (TargetGradientHandles)  |     2 |     2 | medium   |
| D7  | One visibility or lock solo gesture can require several undos                                                                  | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:60 (commitToggle)                     |     2 |     5 | medium   |
| D8  | A mixed-parent drag changes the relative order of dragged rows                                                                 | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:216 (useSceneLayerList)               |     2 |     2 | medium   |
| D9  | The anchor story shows stale polar values after Cartesian edits                                                                | packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.stories.tsx:24 (Stand)                |     2 |     5 | low      |
| D10 | The left ruler can display readings under the wrong unit label                                                                 | packages/ui-canvas/src/components/Rulers/Rulers.tsx:60 (Rulers)                                             |     2 |     3 | medium   |
| D11 | Replacing the scene can carry a held gradient drag into a different document                                                   | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:61 (SceneGradientHandles)   |     3 |     3 | medium   |
| D12 | Unrelated popovers are treated as part of the character editor                                                                 | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:41 (isCharacterChrome)    |     4 |     1 | medium   |
| D13 | The layer list accepts drops that violate the scene's layer ordering                                                           | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:194 (useSceneLayerList)               |     4 |     1 | medium   |
| D14 | The handle mode control disappears when a supplied field set only has polar values                                             | packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:82 (AnchorFields)                 |     5 |     1 | low      |
| D15 | Mixed font faces can yield a falsely definite script baseline shift                                                            | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:107 (scriptPresets)       |     5 |     1 | low      |
| D16 | Screen-space gradients are projected through the viewport again                                                                | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:105 (TargetGradientHandles) |     6 |     1 | medium   |
| D17 | Empty groups cannot receive a drop in the layers list                                                                          | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:157 (useSceneLayerList)               |     6 |     1 | medium   |
| D18 | Bold cannot be turned off for a range inheriting a bold node weight                                                            | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:80 (characterPatch)       |     6 |     1 | medium   |
