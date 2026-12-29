# ui-canvas.panels: saturation

Repeated blind reviews of the area `ui-canvas.panels` (26 files, 1189 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr ledger report ui-canvas.panels` rewrites this file from the ledger.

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
|   7 | codex  |        8 |   8 |       25 |  17 |   3 |       66.3 |   41.3 |    36.5% | $0.74 |    $0.12 |     3.5 |
|   8 | codex  |       10 |   7 |       32 |  20 |   7 |       57.0 |   25.0 |    33.1% | $0.80 |    $0.12 |     4.1 |
|   9 | codex  |       10 |   6 |       38 |  24 |   7 |       74.6 |   36.6 |    34.4% | $0.78 |    $0.12 |     4.0 |
|  10 | codex  |       14 |   5 |       43 |  24 |  10 |       68.9 |   25.9 |    27.8% | $0.87 |    $0.13 |     4.5 |
|  11 | codex  |        8 |   2 |       45 |  25 |  10 |       73.4 |   28.4 |    26.6% | $0.56 |    $0.13 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       28 |       42.6 |   14.6 |    25.7% |       – |
| all sources | Chao2     |        12 |       46 |       11.0 |   31.0 |    27.6% |       – |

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
| D19 | Removing a Sankey node transfers a surviving row's state to the wrong node                                                     | packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:73 (PlotTableView)                        |     7 |     1 | low      |
| D20 | A locked gradient still offers a live draggable handle                                                                         | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:110 (TargetGradientHandles) |     7 |     2 | medium   |
| D21 | A canceled paint action can reopen from the same held gradient handle                                                          | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:88 (TargetGradientHandles)  |     7 |     1 | medium   |
| D22 | Annotation descendants leak into the layer list's content tree                                                                 | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:167 (useSceneLayerList)               |     7 |     5 | medium   |
| D23 | The layer list allows a drag of nodes locked through an ordinary layer                                                         | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:208 (useSceneLayerList)               |     7 |     5 | medium   |
| D24 | An unfinished anchor entry can write to a replacement selection                                                                | packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:72 (AnchorFields)                 |     7 |     2 | medium   |
| D25 | The ruler stories describe tick scales they never demonstrate                                                                  | packages/ui-canvas/src/components/Rulers/Rulers.stories.tsx:43 (RulersPreview)                              |     7 |     1 | low      |
| D26 | Split ruler units clip in a right-to-left workspace                                                                            | packages/ui-canvas/src/components/Rulers/Rulers.module.css:59 (unitTop and unitLeft)                        |     7 |     2 | low      |
| D27 | An interrupted render can move expanded table rows to the wrong items                                                          | packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)                                    |     8 |     4 | medium   |
| D28 | Gradient handles stay active on hidden targets                                                                                 | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:100 (TargetGradientHandles) |     8 |     2 | medium   |
| D29 | Mixed-layer siblings can be listed in the opposite order from their paint                                                      | packages/ui-canvas/src/components/SceneLayerList/useSceneLayerList.ts:158 (useSceneLayerList)               |     8 |     4 | medium   |
| D30 | An uncommitted parameter can carry over to a different last operation                                                          | packages/ui-canvas/src/components/LastOperationPanel/LastOperationPanel.tsx:36 (LastOperationPanel)         |     8 |     2 | medium   |
| D31 | A Y-only anchor field source is treated as empty                                                                               | packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:65 (AnchorFields)                 |     8 |     1 | low      |
| D32 | A partial handle source offers a coordinate mode with no fields                                                                | packages/ui-canvas/src/components/inspector/AnchorFields/AnchorFields.tsx:85 (AnchorFields)                 |     8 |     3 | low      |
| D33 | The character chrome predicate accepts controls belonging to another editor                                                    | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:44 (isCharacterChrome)    |     8 |     1 | medium   |
| D34 | A range-axis XY chart shows an empty Category column                                                                           | packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:37 (PlotTableView)                        |     9 |     1 | low      |
| D35 | Add row silently does nothing after the last series is removed from a range-axis chart                                         | packages/ui-canvas/src/components/PlotDataPanel/PlotTableView.tsx:106 (PlotTableView)                       |     9 |     1 | medium   |
| D36 | The character bar reports zero baseline shift across a mix of superscript and subscript                                        | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:119 (scriptPreset)        |     9 |     2 | medium   |
| D37 | Character decoration controls offer to clear inherited decorations but cannot                                                  | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:88 (characterPatch)       |     9 |     1 | medium   |
| D38 | Moving a bounds-gradient handle on a horizontal line changes its stored units                                                  | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:150 (paintSpace)            |     9 |     1 | medium   |
| D39 | Replacing a chart can commit the old chart's draft title onto the replacement                                                  | packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:54 (PlotDataPanel)                        |     9 |     1 | medium   |
| D40 | A world gradient's handles stay behind when an uncontrolled canvas pans                                                        | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:159 (paintSpace)            |    10 |     2 | medium   |
| D41 | Bounds and local gradient handles miss the layer's parallax transform                                                          | packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx:147 (paintSpace)            |    10 |     1 | medium   |
| D42 | The ruler corner can turn a tick label into a different number                                                                 | packages/ui-canvas/src/components/Rulers/Rulers.tsx:47 (Rulers)                                             |    10 |     1 | low      |
| D43 | The idle Character Options story collapses the row it says it reserves                                                         | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.stories.tsx:21 (Idle)         |    10 |     1 | low      |
| D44 | A pending plot number can try to edit a chart after it was deleted                                                             | packages/ui-canvas/src/components/PlotDataPanel/PlotDataPanel.tsx:44 (PlotDataPanel)                        |    10 |     1 | medium   |
| D45 | Coloring a translucent gradient or pattern can make it opaque                                                                  | packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx:81 (characterPatch)       |    11 |     1 | low      |
| D46 | A plot text draft can edit the wrong item after undo                                                                           | packages/ui-canvas/src/components/PlotDataPanel/rowIds.ts:29 (useRowIds)                                    |    11 |     1 | medium   |
