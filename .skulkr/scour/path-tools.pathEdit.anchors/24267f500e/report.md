# path-tools.pathEdit.anchors: saturation

Repeated blind reviews of the area `path-tools.pathEdit.anchors` (9 files, 837 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.34, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.34. `skulkr scour report path-tools.pathEdit.anchors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.07 |     0.1 |
|   2 | codex  |        6 |   6 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.37 |    $0.06 |     1.7 |
|   3 | codex  |        6 |   5 |       13 |  12 |   1 |       35.0 |   22.0 |    79.1% | $0.45 |    $0.07 |     2.1 |
|   4 | codex  |        5 |   2 |       15 |  11 |   4 |       26.3 |   11.3 |    46.6% | $0.46 |    $0.09 |     2.4 |
|   5 | codex  |        4 |   0 |       15 |   7 |   8 |       17.4 |    2.5 |    19.4% | $0.29 |    $0.11 |     1.1 |
|   6 | codex  |        5 |   1 |       16 |   6 |   8 |       17.9 |    1.9 |    14.0% | $0.52 |    $0.14 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       17 |       19.6 |    2.6 |    17.5% |       – |
| all sources | Chao2     |         7 |       17 |        6.0 |    2.6 |    17.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                     | where                                                                                                                                                     | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Changing the Drape radius mid-drag leaves the snap session's self-snap targets at stale positions, so the lead anchor can snap to geometry of the moving path that has moved               | packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts:19                                                                                               |     – |     0 | medium   |
| D2  | Anchor commands can show as enabled and then do nothing when a path constraint rejects the edit, because availability checks only the scratch geometry and not the extensions' finish step | packages/path-tools/src/pathEdit/anchorEditing.ts:89                                                                                                      |     1 |     3 | medium   |
| D3  | Changing the Drape radius mid-drag leaves the snap session offering self-snap targets at the original location of geometry that has since moved                                            | packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts                                                                                                  |     1 |     1 | low      |
| D4  | The anchor click documentation gives a stale warning about non-modal selection                                                                                                             | packages/path-tools/src/pathEdit/anchorEditing.ts:127 (selectAnchorAction)                                                                                |     2 |     2 | low      |
| D5  | A rejected bend frame leaves the preceding bend eligible to commit                                                                                                                         | packages/path-tools/src/pathEdit/bendSegment.ts:76 (bendSegmentAction)                                                                                    |     2 |     2 | medium   |
| D6  | Join eligibility finishes the candidate with different origins from the commit, so availability can disagree with the result                                                               | packages/path-tools/src/pathEdit/anchorJoin.ts:120 (joinAnchorsAction.enabled)                                                                            |     2 |     2 | low      |
| D7  | Anchor commands can report success after the representation refuses to store the edit                                                                                                      | packages/path-tools/src/pathEdit/anchorEditing.ts:76 (commitAnchorFrame)                                                                                  |     2 |     1 | low      |
| D8  | Joining disjoint Spiro contours assigns point kinds to the wrong coordinates                                                                                                               | packages/path-tools/src/pathEdit/anchorJoin.ts:91 (commitAnchorJoin)                                                                                      |     2 |     1 | medium   |
| D9  | The numeric anchor action documents handle editing as single-selection only                                                                                                                | packages/path-tools/src/pathEdit/anchorFields.ts:51 (setAnchorFieldAction)                                                                                |     2 |     2 | low      |
| D10 | A bare click on an off-outline anchor can clear the node selection                                                                                                                         | packages/path-tools/src/pathEdit/anchorEditing.ts:142 (selectAnchorAction)                                                                                |     3 |     2 | medium   |
| D11 | A refused anchor deletion can fall through and delete the whole path                                                                                                                       | packages/path-tools/src/pathEdit/anchorEditing.ts:213 (deleteAnchorsAction.enabled)                                                                       |     3 |     2 | high     |
| D12 | Anchor marquee ignores the pointer-up position after the drag has started                                                                                                                  | packages/path-tools/src/pathEdit/anchorEditing.ts:312 (areaSelectAnchorsAction)                                                                           |     3 |     2 | medium   |
| D13 | A segment bend ignores the pointer-up position after the drag has started                                                                                                                  | packages/path-tools/src/pathEdit/bendSegment.ts:78 (bendSegmentAction)                                                                                    |     3 |     2 | medium   |
| D14 | Select and Cut measure anchor-click reach using the camera zoom on a parallax layer                                                                                                        | packages/path-tools/src/pathEdit/anchorEditing.ts:154 (selectAnchorAction), packages/path-tools/src/pathEdit/anchorEditing.ts:242 (cutPathAtAnchorAction) |     3 |     1 | medium   |
| D15 | An additive marquee loses the selected mark after sweeping across an anchor                                                                                                                | packages/path-tools/src/pathEdit/anchorEditing.ts:304 (areaSelectAnchorsAction)                                                                           |     4 |     3 | medium   |
| D16 | Anchor dragging can snap to a stale edge beside a rounded corner                                                                                                                           | packages/path-tools/src/pathEdit/editAnchors/dragSnap.ts:29 (anchorDragSnap)                                                                              |     4 |     1 | low      |
| D17 | The typed anchor-field writer accepts an entry the action discards                                                                                                                         | packages/path-tools/src/pathEdit/anchorFields.ts:24 (entryOf)                                                                                             |     6 |     1 | low      |
