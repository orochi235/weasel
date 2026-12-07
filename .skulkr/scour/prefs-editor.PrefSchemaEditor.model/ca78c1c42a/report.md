# prefs-editor.PrefSchemaEditor.model: saturation

Repeated blind reviews of the area `prefs-editor.PrefSchemaEditor.model` (36 files, 2180 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report prefs-editor.PrefSchemaEditor.model` rewrites this file from the ledger.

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
|  17 | codex  |        1 |   0 |       15 |   7 |   5 |       19.6 |    4.6 |    14.3% | $0.02 |    $0.85 |     0.1 |
|  18 | codex  |       17 |  16 |       31 |  23 |   4 |       93.5 |   62.5 |    36.4% | $0.81 |    $0.44 |     4.9 |
|  19 | codex  |       16 |   3 |       34 |  15 |  14 |       41.6 |    7.6 |    17.2% | $0.49 |    $0.41 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        19 |       34 |       19.0 |   52.5 |    60.7% |       – |
| codex × claude | Chapman   |         – |       34 |       86.5 |   52.5 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                        | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A host acknowledgment arriving before send records the pending async submission is never reconciled into the draft and undo history                     | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:102                                |     1 |     4 |      0 | medium   |
| D2  | useSyncExternalStore history subscription lacks getServerSnapshot, so server-rendering AssetEditor throws                                               | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:64                                 |     1 |     1 |      0 | p3       |
| D3  | A key that follows the name renames itself again on every blur when its name's key is taken by a sibling                                                | packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts:34 (followedKeyFor)               |     2 |     0 |      1 | medium   |
| D4  | Changes and ids are rebuilt on every render when the host passes sends inline, reporting to the host on every render                                    | packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:81 (useAssetChanges)           |     2 |     0 |     14 | medium   |
| D5  | ownPaths pairs each target with the wrong node once any target names no node                                                                            | packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts:15 (useSelectedNodes)         |     2 |     0 |     10 | low      |
| D6  | The pairing editor's "Add field…" offers fields that are already paired, so the same field can be paired twice                                          | packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:90 (PairEditor)                 |     3 |     1 |      4 | medium   |
| D7  | An Alt+Cmd alias drag over the preview rebuilds the form on every pointer move                                                                          | packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:91 (usePreviewDrag, `landing`)  |     4 |     0 |      1 | low      |
| D8  | The pairing editor offers the leaf itself as a partner, so a field can be paired with itself                                                            | packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:79 (PairEditor)                 |     5 |     1 |      1 | medium   |
| D9  | A tree drag the preview never accepts leaves the preview's held drop drawn after the drag ends                                                          | packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts:38 (onDragOutside)              |     8 |     1 |      2 | high     |
| D10 | When the shown asset leaves the asset set, the view shows the first asset with the old asset's open rows and saves those folds under the new asset's id | packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:38 (useAssetView)                 |     8 |     0 |      2 | low      |
| D11 | The unplaced tree badges a leaf by `kind` where the structure tree badges it by `type ?? kind`, so the two trees label the same leaf differently        | packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:22 (toRows)                      |    10 |     0 |      2 | low      |
| D12 | When the host replaces the value, the history is cleared but the old draft stays in storage                                                             | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:73 (useDocument, the value effect) |    10 |     0 |      1 | medium   |
| D13 | Dragging loose nodes out of the unplaced list makes the preview treat them as new nodes with no paths                                                   | packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:38 (onDrag), :44 (onDrop)       |    11 |     0 |      2 | low      |
| D14 | The paired row's label field drops a leading space as it is typed                                                                                       | packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:76 (PairEditor write)           |    11 |     0 |      1 | low      |
| D15 | Adding a node under a lead in a folded branch opens only the parent, so the new row stays hidden under a still-folded ancestor                          | packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts:52 (add)                          |    14 |     0 |      1 | low      |
| D16 | Dropping an unplaced setting can throw when its value path overlaps another value path.                                                                 | packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:50 (usePaletteDrop)             |    18 |     2 |      0 | medium   |
| D17 | The structure tree orders action buttons differently from the live preview.                                                                             | packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx:11 (drawnBy)                    |    18 |     2 |      0 | medium   |
| D18 | Deleting a setting can select an alias that was deleted in the same edit.                                                                               | packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts:91 (remove)                         |    18 |     2 |      0 | medium   |
| D19 | Dropping a preview item back in its original position leaves the drag selection active.                                                                 | packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts:60 (moveTo)                         |    18 |     1 |      0 | low      |
| D20 | Acknowledging a schema submission can discard unsent action catalog edits.                                                                              | packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:124 (send)                         |    18 |     2 |      0 | high     |
| D21 | Submission filtering continues to use stale asset metadata.                                                                                             | packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:67 (useAssetChanges)           |    18 |     2 |      0 | medium   |
| D22 | Undo from another asset can reopen a branch that was folded before deletion.                                                                            | packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:88 (stepped)                      |    18 |     2 |      0 | low      |
| D23 | Hovering over the rail changes selection even when Select what is dropped is off.                                                                       | packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts:61 (usePreviewDropZone)     |    18 |     2 |      0 | medium   |
| D24 | Recreating a removed path can silently select an unrelated replacement at that path.                                                                    | packages/prefs-editor/src/PrefSchemaEditor/useEditorSelection.ts:52 (useEditorSelection)     |    18 |     2 |      0 | medium   |
| D25 | Broken aliases in a dialog lack a missing-setting warning.                                                                                              | packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx:38 (useRowMarks)                  |    18 |     1 |      0 | low      |
| D26 | Mixed defaults can make the Set Auto value switch do nothing.                                                                                           | packages/prefs-editor/src/PrefSchemaEditor/autoValueRenderer.tsx:10 (autoValueRenderer)      |    18 |     1 |      0 | medium   |
| D27 | A host update during a preview drag can cause the drop to throw.                                                                                        | packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:96 (usePreviewDrag)             |    18 |     1 |      0 | medium   |
| D28 | Pressing a bar control's button can start a layout drag.                                                                                                | packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:53 (usePreviewDrag)             |    18 |     1 |      0 | medium   |
| D29 | Deleting a search result can select a row hidden by the filter.                                                                                         | packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts:19 (heirAfter)                       |    18 |     1 |      0 | low      |
| D30 | Reverting an invalid key edit leaves a validation error on the restored key.                                                                            | packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts:13 (useKeyDraft)                  |    18 |     2 |      0 | low      |
| D31 | Search matches in the unplaced tree can remain hidden under a collapsed group.                                                                          | packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:77 (UnplacedTree)                |    18 |     2 |      0 | medium   |
| D32 | A layout pointer can display its target's name alongside a stale tooltip.                                                                               | packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx:64 (toTreeNodes)                |    19 |     1 |      0 | low      |
| D33 | The tree rejects new fields in objects that accept moved fields.                                                                                        | packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:89 (treeTakesNew)                  |    19 |     1 |      0 | medium   |
| D34 | The preview rejects a valid field drop beside an object field.                                                                                          | packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:28 (previewTarget)                 |    19 |     1 |      0 | medium   |
