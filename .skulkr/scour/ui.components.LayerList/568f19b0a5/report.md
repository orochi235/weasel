# ui.components.LayerList: saturation

Repeated blind reviews of the area `ui.components.LayerList` (11 files, 887 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.13. `skulkr scour report ui.components.LayerList` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.18 |     0.1 |
|   3 | codex  |        5 |   4 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $0.27 |    $0.10 |     1.2 |
|   4 | codex  |        5 |   3 |        9 |   7 |   1 |       16.9 |    7.9 |    53.3% | $0.28 |    $0.10 |     1.0 |
|   5 | codex  |        7 |   3 |       12 |   8 |   2 |       24.8 |   12.8 |    37.4% | $0.28 |    $0.10 |     1.0 |
|   6 | codex  |        7 |   1 |       13 |   6 |   4 |       16.8 |    3.8 |    18.2% | $0.28 |    $0.11 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       14.5 |    2.5 |    14.3% |       – |
| all sources | Chao2     |         6 |       13 |        6.0 |    3.8 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                   | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | moveLayers duplicates a layer when the move's ids repeat, so tree rows lose unique ids                                                          | packages/ui/src/components/LayerList/layerTree.ts:36 (moveLayers)       |     1 |     1 | low      |
| D2  | A removed layer's explicit collapse choice stays stored by ID, so a later layer reusing that ID inherits it instead of its own defaultCollapsed | packages/ui/src/components/LayerList/LayerList.tsx:30                   |     2 |     5 | medium   |
| D3  | A rename reopens after its ancestor is collapsed and expanded                                                                                   | packages/ui/src/components/LayerList/LayerList.tsx:64 (HeldLayerList)   |     3 |     4 | medium   |
| D4  | Disabled lists still dispatch row context menus                                                                                                 | packages/ui/src/components/LayerList/LayerList.tsx:95 (HeldLayerList)   |     3 |     1 | medium   |
| D5  | Read-only lock buttons are exposed as enabled                                                                                                   | packages/ui/src/components/LayerList/RowParts.tsx:84 (LockToggle)       |     3 |     2 | medium   |
| D6  | Dropping into a group bypasses a fixed wall between top-level rows                                                                              | packages/ui/src/components/LayerList/layerTree.ts:117 (crossesWall)     |     3 |     2 | medium   |
| D7  | Confirming an untouched rename commits the stale draft and can overwrite a label that changed since the rename opened                           | packages/ui/src/components/LayerList/RowParts.tsx:56 (RenameField)      |     4 |     3 | medium   |
| D8  | A list with only rename enabled embeds a textbox inside an ARIA treeitem                                                                        | packages/ui/src/components/LayerList/layerNodes.tsx:20 (layerNodes)     |     4 |     1 | medium   |
| D9  | Visibility solo can hide every eligible layer while the soloed target itself stays invisible                                                    | packages/ui/src/components/LayerList/layerSolo.ts:23 (soloLayer)        |     4 |     2 | medium   |
| D10 | Moving a group also moves its fixed and locked descendants                                                                                      | packages/ui/src/components/LayerList/layerNodes.tsx:36 (layerNodes)     |     5 |     2 | medium   |
| D11 | Alt-click on the only locked row locks the remaining editable rows                                                                              | packages/ui/src/components/LayerList/layerSolo.ts:32 (soloLayer)        |     5 |     1 | medium   |
| D12 | The add palette overflows narrow layer panels                                                                                                   | packages/ui/src/components/LayerList/LayerList.module.css:27 (.palette) |     5 |     1 | low      |
| D13 | A layer list enables selection when only the selection callback is supplied                                                                     | packages/ui/src/components/LayerList/LayerList.tsx:90 (HeldLayerList)   |     6 |     1 | low      |
