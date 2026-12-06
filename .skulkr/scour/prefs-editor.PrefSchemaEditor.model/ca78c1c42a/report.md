# prefs-editor.PrefSchemaEditor.part2: saturation

Repeated blind reviews of the area `prefs-editor.PrefSchemaEditor.part2` (36 files, 2180 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.16, or 40 occasions have run.
Stopped: D4 has been found 14 times, so it goes to a spot fix first. The next defect should cost about $1.66. `skulkr scour report prefs-editor.PrefSchemaEditor.part2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.09 |     0.2 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.41 |    $0.32 |     2.6 |
|   3 | claude |        2 |   1 |        6 |   5 |   1 |        9.3 |    3.3 |    59.5% | $1.03 |    $0.44 |     3.4 |
|   4 | claude |        3 |   1 |        7 |   5 |   1 |       10.8 |    3.8 |    44.1% | $0.80 |    $0.49 |     2.3 |
|   5 | claude |        2 |   1 |        8 |   5 |   1 |       12.0 |    4.0 |    35.0% | $0.98 |    $0.55 |     2.9 |
|   6 | claude |        2 |   0 |        8 |   5 |   1 |       12.2 |    4.2 |    30.9% | $0.62 |    $0.63 |     1.8 |
|   7 | claude |        3 |   0 |        8 |   5 |   0 |       16.6 |    8.6 |    25.6% | $0.65 |    $0.71 |     1.9 |
|   8 | claude |        4 |   2 |       10 |   7 |   0 |       28.4 |   18.4 |    30.4% | $0.91 |    $0.66 |     3.0 |
|   9 | claude |        2 |   0 |       10 |   6 |   1 |       16.7 |    6.7 |    24.0% | $0.87 |    $0.74 |     2.8 |
|  10 | claude |        4 |   2 |       12 |   8 |   1 |       24.6 |   12.6 |    27.8% | $0.83 |    $0.69 |     2.6 |
|  11 | claude |        3 |   2 |       14 |  10 |   1 |       34.5 |   20.5 |    31.6% | $0.81 |    $0.65 |     2.5 |
|  12 | claude |        1 |   0 |       14 |  10 |   1 |       34.6 |   20.6 |    30.7% | $0.79 |    $0.71 |     2.3 |
|  13 | claude |        2 |   0 |       14 |  10 |   1 |       34.8 |   20.8 |    28.9% | $0.78 |    $0.76 |     2.4 |
|  14 | claude |        5 |   1 |       15 |   9 |   3 |       27.5 |   12.5 |    22.0% | $0.72 |    $0.76 |     2.5 |
|  15 | claude |        2 |   0 |       15 |   9 |   3 |       27.6 |   12.6 |    21.0% | $0.62 |    $0.80 |     2.0 |
|  16 | claude |        3 |   0 |       15 |   8 |   4 |       22.5 |    7.5 |    17.0% | $0.77 |    $0.85 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |        15 |       13 |       17.2 |    4.2 |    13.0% |       – |
| all sources    | Chao2     |        16 |       15 |       22.5 |    7.5 |    17.0% |       – |
| codex × claude | Chapman   |         – |       15 |       41.0 |   26.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                        | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A host acknowledgment arriving before send records the pending async submission is never reconciled into the draft and undo history                     | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:102                                |     1 |     1 |      0 | p2       |
| D2  | useSyncExternalStore history subscription lacks getServerSnapshot, so server-rendering AssetEditor throws                                               | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:64                                 |     1 |     1 |      0 | p3       |
| D3  | A key that follows the name renames itself again on every blur when its name's key is taken by a sibling                                                | packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts:34 (followedKeyFor)               |     2 |     0 |      1 | medium   |
| D4  | Changes and ids are rebuilt on every render when the host passes sends inline, reporting to the host on every render                                    | packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:81 (useAssetChanges)           |     2 |     0 |     14 | medium   |
| D5  | ownPaths pairs each target with the wrong node once any target names no node                                                                            | packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes)         |     2 |     0 |     10 | low      |
| D6  | The pairing editor's "Add field…" offers fields that are already paired, so the same field can be paired twice                                          | packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:90 (PairEditor)                 |     3 |     0 |      4 | low      |
| D7  | An Alt+Cmd alias drag over the preview rebuilds the form on every pointer move                                                                          | packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:91 (usePreviewDrag, `landing`)  |     4 |     0 |      1 | low      |
| D8  | The pairing editor offers the leaf itself as a partner, so a field can be paired with itself                                                            | packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:79 (PairEditor)                 |     5 |     0 |      1 | low      |
| D9  | A tree drag the preview never accepts leaves the preview's held drop drawn after the drag ends                                                          | packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts:38 (onDragOutside)              |     8 |     0 |      2 | high     |
| D10 | When the shown asset leaves the asset set, the view shows the first asset with the old asset's open rows and saves those folds under the new asset's id | packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:38 (useAssetView)                 |     8 |     0 |      2 | low      |
| D11 | The unplaced tree badges a leaf by `kind` where the structure tree badges it by `type ?? kind`, so the two trees label the same leaf differently        | packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:22 (toRows)                      |    10 |     0 |      2 | low      |
| D12 | When the host replaces the value, the history is cleared but the old draft stays in storage                                                             | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:73 (useDocument, the value effect) |    10 |     0 |      1 | medium   |
| D13 | Dragging loose nodes out of the unplaced list makes the preview treat them as new nodes with no paths                                                   | packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:38 (onDrag), :44 (onDrop)       |    11 |     0 |      2 | low      |
| D14 | The paired row's label field drops a leading space as it is typed                                                                                       | packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:76 (PairEditor write)           |    11 |     0 |      1 | low      |
| D15 | Adding a node under a lead in a folded branch opens only the parent, so the new row stays hidden under a still-folded ancestor                          | packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts:52 (add)                          |    14 |     0 |      1 | low      |
