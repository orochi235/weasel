# ui.components.LayerList: saturation

Repeated blind reviews of the area `ui.components.LayerList` (11 files, 887 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D16 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.36. `skulkr ledger report ui.components.LayerList` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.36 |     0.1 |
|   3 | codex  |        5 |   4 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.27 |    $0.12 |     1.2 |
|   4 | codex  |        5 |   3 |        8 |   7 |   1 |       15.9 |    7.9 |    71.0% | $0.28 |    $0.11 |     1.0 |
|   5 | codex  |        7 |   3 |       11 |   8 |   2 |       23.8 |   12.8 |    47.4% | $0.28 |    $0.11 |     1.0 |
|   6 | codex  |        7 |   1 |       12 |   6 |   4 |       15.8 |    3.8 |    22.6% | $0.28 |    $0.12 |     1.3 |
|   7 | codex  |        4 |   3 |       15 |   9 |   4 |       23.7 |    8.7 |    32.7% | $0.34 |    $0.12 |     1.7 |
|   8 | codex  |        7 |   5 |       20 |  12 |   6 |       30.5 |   10.5 |    33.9% | $0.33 |    $0.11 |     2.0 |
|   9 | codex  |        4 |   1 |       21 |  11 |   7 |       28.7 |    7.7 |    27.1% | $0.42 |    $0.12 |     2.6 |
|  10 | codex  |        5 |   0 |       21 |  10 |   5 |       30.0 |    9.0 |    22.5% | $0.34 |    $0.14 |     1.8 |
|  11 | codex  |        6 |   1 |       22 |  11 |   4 |       35.8 |   13.8 |    22.3% | $0.32 |    $0.15 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       10 |       18.0 |    8.0 |    17.8% |       – |
| all sources | Chao2     |        11 |       22 |       11.0 |   13.8 |    22.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | moveLayers duplicates a layer when the move's ids repeat, so tree rows lose unique ids                                                          | packages/ui/src/components/LayerList/layerTree.ts:36 (moveLayers)                         |     1 |     1 | low      |
| D2  | A removed layer's explicit collapse choice stays stored by ID, so a later layer reusing that ID inherits it instead of its own defaultCollapsed | packages/ui/src/components/LayerList/LayerList.tsx:30                                     |     2 |     6 | medium   |
| D3  | A rename reopens after its ancestor is collapsed and expanded                                                                                   | packages/ui/src/components/LayerList/LayerList.tsx:64 (HeldLayerList)                     |     3 |     4 | medium   |
| D4  | Disabled lists still dispatch row context menus                                                                                                 | packages/ui/src/components/LayerList/LayerList.tsx:95 (HeldLayerList)                     |     3 |     1 | medium   |
| D5  | Read-only lock buttons are exposed as enabled                                                                                                   | packages/ui/src/components/LayerList/RowParts.tsx:84 (LockToggle)                         |     3 |     2 | medium   |
| D6  | Dropping into a group bypasses a fixed wall between top-level rows                                                                              | packages/ui/src/components/LayerList/layerTree.ts:117 (crossesWall)                       |     3 |     2 | medium   |
| D7  | Confirming an untouched rename commits the stale draft and can overwrite a label that changed since the rename opened                           | packages/ui/src/components/LayerList/RowParts.tsx:56 (RenameField)                        |     4 |     3 | medium   |
| D8  | A list with only rename enabled embeds a textbox inside an ARIA treeitem                                                                        | packages/ui/src/components/LayerList/layerNodes.tsx:20 (layerNodes)                       |     4 |     1 | medium   |
| D9  | Visibility solo can hide every eligible layer while the soloed target itself stays invisible                                                    | packages/ui/src/components/LayerList/layerSolo.ts:23 (soloLayer)                          |     4 |     2 | medium   |
| D10 | Moving a group also moves its fixed and locked descendants                                                                                      | packages/ui/src/components/LayerList/layerNodes.tsx:36 (layerNodes)                       |     5 |     2 | medium   |
| D11 | Alt-click on the only locked row locks the remaining editable rows                                                                              | packages/ui/src/components/LayerList/layerSolo.ts:32 (soloLayer)                          |     5 |     1 | medium   |
| D12 | The add palette overflows narrow layer panels                                                                                                   | packages/ui/src/components/LayerList/LayerList.module.css:27 (.palette)                   |     5 |     1 | low      |
| D13 | A layer list enables selection when only the selection callback is supplied                                                                     | packages/ui/src/components/LayerList/LayerList.tsx:90 (HeldLayerList)                     |     6 |     1 | low      |
| D14 | Visibility solo turns off dependencies of a required row                                                                                        | packages/ui/src/components/LayerList/layerSolo.ts:38 (soloLayer)                          |     7 |     4 | medium   |
| D15 | Soloing a group hides dependencies required by the children it keeps                                                                            | packages/ui/src/components/LayerList/layerSolo.ts:29 (soloLayer)                          |     7 |     1 | medium   |
| D16 | Reparenting a row during rename silently resets its draft                                                                                       | packages/ui/src/components/LayerList/RowParts.tsx:48 (RenameField)                        |     7 |     5 | medium   |
| D17 | Visibility solo hides the containers of a required layer, so the required layer is hidden with them                                             | packages/ui/src/components/LayerList/layerSolo.ts:42 (soloLayer)                          |     8 |     4 | medium   |
| D18 | Alt-clicking a lone locked layer reports a change with no entries                                                                               | packages/ui/src/components/LayerList/RowParts.tsx:98 (LockToggle)                         |     8 |     4 | low      |
| D19 | A row's context menu can override the rename field's text-editing menu                                                                          | packages/ui/src/components/LayerList/RowParts.tsx:63 (RenameField)                        |     8 |     3 | medium   |
| D20 | An icon-only title can leave a layer row without an accessible name                                                                             | packages/ui/src/components/LayerList/RowParts.tsx:42 (RowLabel)                           |     8 |     1 | medium   |
| D21 | moveLayers silently drops a requested child from the moved block                                                                                | packages/ui/src/components/LayerList/layerTree.ts:24 (moveLayers)                         |     8 |     1 | low      |
| D22 | A long add kind can extend past the panel even after the palette wraps                                                                          | packages/ui/src/components/LayerList/LayerList.module.css:36 (.add)                       |     9 |     1 | low      |
| D23 | The unlocked icon stays invisible when its lock toggle is reached by keyboard focus                                                             | packages/ui/src/components/LayerList/LayerList.module.css:108 (.lockToggle:focus-visible) |    11 |     1 | medium   |
