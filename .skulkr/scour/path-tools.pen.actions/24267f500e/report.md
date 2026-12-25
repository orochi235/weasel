# path-tools.pen.actions: saturation

Repeated blind reviews of the area `path-tools.pen.actions` (7 files, 700 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.32. `skulkr scour report path-tools.pen.actions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   0 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.00 |     0.2 |
|   2 | codex  |       10 |   9 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.25 |    $0.02 |     1.9 |
|   3 | codex  |       11 |   4 |       15 |   7 |   7 |       17.3 |    2.3 |    14.6% | $0.27 |    $0.04 |     1.8 |
|   4 | codex  |       10 |   2 |       17 |   8 |   1 |       27.5 |   10.5 |    21.1% | $0.30 |    $0.05 |     2.4 |
|   5 | codex  |       10 |   1 |       18 |   8 |   1 |       29.2 |   11.2 |    16.7% | $0.24 |    $0.06 |     1.6 |
|   6 | codex  |        8 |   8 |       26 |  16 |   1 |       76.0 |   50.0 |    29.5% | $0.34 |    $0.05 |     1.5 |
|   7 | codex  |        5 |   0 |       26 |  11 |   6 |       34.6 |    8.6 |    16.0% | $0.28 |    $0.06 |     1.0 |
|   8 | codex  |        6 |   2 |       28 |  13 |   2 |       65.0 |   37.0 |    19.5% | $0.31 |    $0.07 |     1.3 |
|   9 | codex  |        7 |   0 |       28 |  10 |   5 |       36.9 |    8.9 |    12.5% | $0.36 |    $0.08 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       10 |       10.4 |    0.4 |     3.3% |       – |
| all sources | Chao2     |        10 |       28 |        9.0 |    6.1 |    10.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                   | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | Closing a pen path with a handle drag passes empty onEnd deps to closeCurrent, so the commit inserts nothing and the drawing (or pending continuation edit) is discarded | packages/path-tools/src/pen/penActions.ts:204 (onEnd closing branch)    |     1 |     1 | medium   |
| D2  | A refused continuation join still deletes the other path, because commitJoin appends its delete op even when editOps is empty                                            | packages/path-tools/src/pen/penJoin.ts:70 (commitJoin)                  |     1 |     5 | high     |
| D3  | Double-clicking to join can remove the joined path's endpoint.                                                                                                           | packages/path-tools/src/pen/penActions.ts:127 (createFinishOpenAction)  |     2 |     4 | medium   |
| D4  | Picking up a quadratic path and immediately finishing rewrites it.                                                                                                       | packages/path-tools/src/pen/penContinuation.ts:41 (commitContinuation)  |     2 |     4 | medium   |
| D5  | The handle being dragged to close a path has no preview marker.                                                                                                          | packages/path-tools/src/pen/penPreviewLayer.ts:141 (anchorMarks)        |     2 |     4 | medium   |
| D6  | The preview hides an endpoint's incoming handle when it has no outgoing handle.                                                                                          | packages/path-tools/src/pen/penPreviewLayer.ts:141 (anchorMarks)        |     2 |     1 | low      |
| D7  | Removing a join target mid-drag crashes on release.                                                                                                                      | packages/path-tools/src/pen/penJoin.ts:41 (commitJoin)                  |     2 |     4 | medium   |
| D8  | Finishing a continuation overwrites edits made since pickup.                                                                                                             | packages/path-tools/src/pen/penContinuation.ts:35 (commitContinuation)  |     2 |     4 | medium   |
| D9  | Endpoint snapping can disagree with the preview close hint.                                                                                                              | packages/path-tools/src/pen/penActions.ts:93 (createPlaceAnchorAction)  |     2 |     4 | medium   |
| D10 | The closing curve is absent from the preview during a closing-handle drag.                                                                                               | packages/path-tools/src/pen/penPreviewLayer.ts:167 (penPreviewCommands) |     2 |     3 | medium   |
| D11 | The pen preview squares off existing rounded corners.                                                                                                                    | packages/path-tools/src/pen/penPreviewLayer.ts:79 (subpathToPath)       |     2 |     2 | low      |
| D12 | A modifier-click fails to place a second anchor in a one-anchor draft.                                                                                                   | packages/path-tools/src/pen/penActions.ts:117 (createFinishOpenAction)  |     3 |     1 | low      |
| D13 | A refused join clears the draft and calls the insertion callback.                                                                                                        | packages/path-tools/src/pen/penJoin.ts:82 (commitJoin)                  |     3 |     3 | medium   |
| D14 | Double-clicking the start of a two-anchor draft commits a degenerate closed path.                                                                                        | packages/path-tools/src/pen/penActions.ts:93 (createPlaceAnchorAction)  |     3 |     1 | medium   |
| D15 | Starting a handle drag clears its initial snap readout.                                                                                                                  | packages/path-tools/src/pen/penActions.ts:178 (createDragHandleAction)  |     3 |     1 | low      |
| D16 | A mixed compound path loses fill on its closed subpaths                                                                                                                  | packages/path-tools/src/pen/penCommit.ts:33 (commitPen)                 |     4 |     1 | medium   |
| D17 | Double-clicking an already placed last anchor stores a duplicate                                                                                                         | packages/path-tools/src/pen/penActions.ts:127 (createFinishOpenAction)  |     4 |     1 | medium   |
| D18 | Closing a path can reuse stale Alt modifier state from an earlier handle drag.                                                                                           | packages/path-tools/src/pen/penHandle.ts:43 (pullHandle)                |     5 |     1 | medium   |
| D19 | Double-click finishing drops a distinct nearby endpoint                                                                                                                  | packages/path-tools/src/pen/penActions.ts:149 (takeBackDoubleClick)     |     6 |     4 | medium   |
| D20 | Rebasing a continuation can undo a close the user just drew                                                                                                              | packages/path-tools/src/pen/penContinuation.ts:52 (refreshContinuation) |     6 |     2 | medium   |
| D21 | Continuing a path can overwrite concurrent corner edits                                                                                                                  | packages/path-tools/src/pen/penContinuation.ts:36 (refreshContinuation) |     6 |     4 | medium   |
| D22 | Drag-joining after a target endpoint moves distorts the target segment                                                                                                   | packages/path-tools/src/pen/penJoin.ts:55 (commitJoin)                  |     6 |     4 | medium   |
| D23 | Rebasing a close drag drops the handles the user pulled                                                                                                                  | packages/path-tools/src/pen/penContinuation.ts:46 (refreshContinuation) |     6 |     2 | medium   |
| D24 | Panning during a continuation shifts the committed extension away from the placement                                                                                     | packages/path-tools/src/pen/penContinuation.ts:72 (commitContinuation)  |     6 |     1 | medium   |
| D25 | Continued rounded corners change shape in the preview under nonuniform zoom                                                                                              | packages/path-tools/src/pen/penPreviewLayer.ts:83 (subpathToPath)       |     6 |     2 | medium   |
| D26 | The closing preview ignores the first anchor's incoming handle                                                                                                           | packages/path-tools/src/pen/penPreviewLayer.ts:170 (penPreviewCommands) |     6 |     4 | medium   |
| D27 | A refused insertion clears the finished pen draft                                                                                                                        | packages/path-tools/src/pen/penCommit.ts:37 (commitPen)                 |     8 |     2 | medium   |
| D28 | A stale continuation can consume a different subpath at the same index                                                                                                   | packages/path-tools/src/pen/penContinuation.ts:39 (refreshContinuation) |     8 |     1 | low      |
