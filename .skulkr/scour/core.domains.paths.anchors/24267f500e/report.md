# core.domains.paths.anchors: saturation

Repeated blind reviews of the area `core.domains.paths.anchors` (10 files, 1198 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr ledger report core.domains.paths.anchors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.3 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.33 |    $0.08 |     1.3 |
|   3 | codex  |        6 |   4 |       11 |   9 |   2 |       24.5 |   13.5 |    56.6% | $0.36 |    $0.08 |     1.5 |
|   4 | codex  |        5 |   0 |       11 |   6 |   3 |       15.5 |    4.5 |    25.0% | $0.33 |    $0.11 |     1.3 |
|   5 | codex  |        8 |   3 |       14 |   8 |   2 |       26.8 |   12.8 |    27.4% | $0.42 |    $0.12 |     1.8 |
|   6 | codex  |        5 |   2 |       16 |   9 |   3 |       27.3 |   11.3 |    25.6% | $0.39 |    $0.13 |     1.6 |
|   7 | codex  |       10 |   9 |       25 |  17 |   4 |       56.0 |   31.0 |    38.4% | $0.61 |    $0.11 |     2.9 |
|   8 | codex  |        8 |   2 |       27 |  14 |   8 |       37.7 |   10.7 |    24.6% | $0.47 |    $0.12 |     2.2 |
|   9 | codex  |        8 |   1 |       28 |  11 |  10 |       33.4 |    5.4 |    15.7% | $0.56 |    $0.13 |     2.8 |
|  10 | codex  |        9 |   4 |       32 |  15 |   8 |       44.7 |   12.7 |    20.3% | $0.55 |    $0.13 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       18 |       25.6 |    7.6 |    19.8% |       – |
| all sources | Chao2     |        11 |       32 |       10.0 |   12.8 |    20.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                                          | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Committed world-space path lookup uses scenePoseFrame for the parent frame, so an ancestor's live pose preview shifts the supposedly committed path | packages/core/src/domains/paths/nodeFrame.ts:91 (nodeFrameOf)                                  |     1 |     1 | low      |
| D2  | Selected anchor fill ignores the configured anchor stroke default                                                                                   | packages/core/src/domains/paths/anchorMarkers.ts:55 (pathOverlayStyleOf)                       |     2 |     5 | low      |
| D3  | Splitting a variable-width stroke loses the interpolated width when the base width is omitted                                                       | packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)                                 |     2 |     5 | medium   |
| D4  | The anchor overlay can combine previews that the node renderer keeps separate                                                                       | packages/core/src/domains/paths/editablePath.ts:152 (previewedShape)                           |     2 |     2 | medium   |
| D5  | A path-edit extension can return a removal that silently discards its updates                                                                       | packages/core/src/domains/paths/pathEditExtension.ts:117 (PathEditOther)                       |     2 |     1 | low      |
| D6  | Host-driven target changes reuse the previous path's anchor selection                                                                               | packages/core/src/domains/paths/pathEditState.ts:104 (createPathEditState)                     |     2 |     3 | medium   |
| D7  | Path-only preview omits extension data changes and removals                                                                                         | packages/core/src/domains/paths/pathEditExtension.ts:132 (FinishedPathEdit)                    |     2 |     2 | medium   |
| D8  | Inserting an anchor discards a blend of world and screen stroke widths                                                                              | packages/core/src/domains/paths/anchorData.ts:54 (carryWidths)                                 |     3 |     5 | medium   |
| D9  | A painter registered in another scene can disable editing of a plain rectangle                                                                      | packages/core/src/domains/paths/editablePath.ts:37 (drawsPoseAlone)                            |     3 |     3 | medium   |
| D10 | Reopening the same path with selected anchors can leave an extension mark selected                                                                  | packages/core/src/domains/paths/pathEditState.ts:137 (setSelectedAnchors)                      |     3 |     1 | medium   |
| D11 | Removing an extension leaves its invisible mark selected                                                                                            | packages/core/src/domains/paths/pathEditState.ts:154 (setExtensions)                           |     3 |     2 | low      |
| D12 | A dense Spiro curve loses its point-kind markers                                                                                                    | packages/core/src/domains/paths/anchorMarkers.ts:137 (anchorMarkerCommands)                    |     5 |     1 | low      |
| D13 | Rounded paths gain editable anchors when their pose is stretched or skewed                                                                          | packages/core/src/domains/paths/editablePath.ts:82 (resolveEditablePathOf)                     |     5 |     2 | medium   |
| D14 | Document-space path reads include the view's scroll offset                                                                                          | packages/core/src/domains/paths/nodeFrame.ts:98 (shownNodeOf)                                  |     5 |     1 | medium   |
| D15 | Shown path reads ignore the data portion of scene overrides                                                                                         | packages/core/src/domains/paths/nodeFrame.ts:94 (shownNodeOf)                                  |     6 |     1 | medium   |
| D16 | Extension mark callbacks miss the screen scale promised by their target contract                                                                    | packages/core/src/domains/paths/pathEditExtension.ts:39 (PathEditTarget.scale)                 |     6 |     1 | low      |
| D17 | Overlay settings passed as explicit undefined erase the defaults                                                                                    | packages/core/src/domains/paths/anchorMarkers.ts:58 (pathOverlayStyleOf)                       |     7 |     4 | medium   |
| D18 | A retarget the host refuses still clears the current path's selection                                                                               | packages/core/src/domains/paths/pathEditState.ts:167 (createPathEditState, setEditingId)       |     7 |     2 | medium   |
| D19 | Host-owned anchor writes can select anchors on the wrong path during a deferred switch                                                              | packages/core/src/domains/paths/pathEditState.ts:190 (createPathEditState, setSelectedAnchors) |     7 |     3 | medium   |
| D20 | Preview classification can turn a custom-painted mark into a rectangle                                                                              | packages/core/src/domains/paths/editablePath.ts:165 (previewedShape)                           |     7 |     2 | medium   |
| D21 | A collapsed stored RectPath stays collapsed in path edit after its pose expands                                                                     | packages/core/src/domains/paths/editablePath.ts:66 (classifyPathStorage)                       |     7 |     2 | low      |
| D22 | Panning displaces the edit outline's implicit start from its anchor                                                                                 | packages/core/src/domains/paths/anchorMarkers.ts:69 (onScreen)                                 |     7 |     3 | medium   |
| D23 | Anchor edits turn missing stroke colors into transparent black                                                                                      | packages/core/src/domains/paths/anchorData.ts:63 (anchorDataPatch)                             |     7 |     4 | medium   |
| D24 | Path edit ignores a composing scene's frame for polygon poses                                                                                       | packages/core/src/domains/paths/nodeFrame.ts:46 (nodeFramesOf)                                 |     7 |     1 | medium   |
| D25 | A path can recover stale edit state after a host closes and reopens it                                                                              | packages/core/src/domains/paths/pathEditState.ts:146 (createPathEditState, getEditingId)       |     7 |     2 | medium   |
| D26 | An open request the host has already applied stays pending and can mask the next path the host sets                                                 | packages/core/src/domains/paths/pathEditState.ts:169 (createPathEditState)                     |     8 |     1 | medium   |
| D27 | A finishing extension can reorder path points but has no way to carry their origins                                                                 | packages/core/src/domains/paths/pathEditExtension.ts:170 (FinishedPathEdit)                    |     8 |     1 | medium   |
| D28 | The shown outline ignores a path-only geometry override                                                                                             | packages/core/src/domains/paths/nodeFrame.ts:132 (shownNodeOf)                                 |     9 |     1 | medium   |
| D29 | Stale representations receive edits in the wrong coordinate layout                                                                                  | packages/core/src/domains/paths/editablePath.ts:146 (storeEditablePath)                        |    10 |     1 | medium   |
| D30 | Rect path promotion can change which drawn corner each anchor index names                                                                           | packages/core/src/domains/paths/editablePath.ts:66 (classifyPathStorage)                       |    10 |     1 | medium   |
| D31 | An unaccepted host request can hide canvas-owned path-edit state indefinitely                                                                       | packages/core/src/domains/paths/pathEditState.ts:129 (createPathEditState)                     |    10 |     1 | medium   |
| D32 | Editing a stretched rounded path assigns paint from the wrong source anchors                                                                        | packages/core/src/domains/paths/anchorData.ts:55 (anchorDataPatch)                             |    10 |     1 | medium   |
