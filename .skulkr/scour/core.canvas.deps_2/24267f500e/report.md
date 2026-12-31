# core.canvas.deps_2: saturation

Repeated blind reviews of the area `core.canvas.deps_2` (16 files, 890 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D13 has been found 6 times, so it goes to a spot fix first. The next defect should cost about $0.55. `skulkr ledger report core.canvas.deps_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $0.43 |     0.2 |
|   3 | codex  |        2 |   2 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.16 |    $0.20 |     0.1 |
|   4 | codex  |        3 |   3 |        6 |   5 |   1 |        9.8 |    3.8 |    63.0% | $0.36 |    $0.16 |     1.4 |
|   5 | codex  |        4 |   3 |        9 |   7 |   2 |       18.8 |    9.8 |    55.7% | $0.47 |    $0.16 |     2.1 |
|   6 | codex  |        4 |   1 |       10 |   6 |   3 |       15.0 |    5.0 |    33.3% | $0.31 |    $0.17 |     1.1 |
|   7 | codex  |        5 |   0 |       10 |   3 |   5 |       10.8 |    0.8 |     9.6% | $0.44 |    $0.22 |     1.7 |
|   8 | codex  |        3 |   1 |       11 |   4 |   5 |       12.4 |    1.4 |    12.8% | $0.37 |    $0.23 |     1.3 |
|   9 | codex  |        5 |   5 |       16 |   9 |   5 |       23.2 |    7.2 |    28.2% | $0.53 |    $0.19 |     2.7 |
|  10 | codex  |        6 |   5 |       21 |  13 |   6 |       33.7 |   12.7 |    34.7% | $0.53 |    $0.17 |     2.7 |
|  11 | codex  |        5 |   2 |       23 |  13 |   7 |       34.0 |   11.0 |    30.1% | $0.57 |    $0.18 |     5.0 |
|  12 | codex  |        4 |   0 |       23 |  12 |   6 |       34.0 |   11.0 |    25.6% | $0.55 |    $0.20 |     4.7 |
|  13 | codex  |        5 |   0 |       23 |  10 |   8 |       28.8 |    5.8 |    18.4% | $0.53 |    $0.23 |     4.7 |
|  14 | codex  |        7 |   2 |       25 |  12 |   6 |       36.1 |   11.1 |    20.3% | $0.56 |    $0.23 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       25.7 |   11.7 |    23.8% |       – |
| all sources | Chao2     |        15 |       25 |       14.0 |   13.4 |    20.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                    | where                                                                                       | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A second show() after the canvas API getter changes skips registering on the new canvas, so the preview stays on the old canvas and the first cleanup can no longer detach it                             | packages/core/src/canvas/deps/previewPaths.ts:23 (show)                                     |     1 |     2 | low      |
| D2  | Transform followers get the moved path in the wrong world position after a reparent, because the pending-batch recorder ignores parent changes and nodeAfter resolves the new pose through the old parent | packages/core/src/canvas/deps/pathEditCommits.ts:136 (transformOps / writtenBy / nodeAfter) |     3 |     5 | medium   |
| D3  | Transform followers' ctx.node(id) reports the old data when the same transform clears it to null or undefined, because nodeAfter falls back with ?? to the committed payload                              | packages/core/src/canvas/deps/pathEditCommits.ts:135 (nodeAfter)                            |     3 |     1 | low      |
| D4  | Inserting into a container with a derived pose uses its stored frame instead of the derived one                                                                                                           | packages/core/src/canvas/deps/insertSite.ts:39 (siteIn)                                     |     4 |     2 | medium   |
| D5  | Path edit commits can resolve the path through a different parent frame from the one the edit extension uses                                                                                              | packages/core/src/canvas/deps/pathEditCommits.ts:108 (reshapeOps)                           |     4 |     2 | medium   |
| D6  | A retained camera API throws after the host removes its recenter callback                                                                                                                                 | packages/core/src/canvas/deps/view.ts:68 (useViewDepSource)                                 |     4 |     2 | medium   |
| D7  | Inset-view actions pick targets using the surface view instead of the inset's own view                                                                                                                    | packages/core/src/canvas/deps/nodeAtPoint.ts:25 (useNodeAtPointDepSource)                   |     5 |     2 | medium   |
| D8  | Keyboard context menus use the wrong camera in an inset view                                                                                                                                              | packages/core/src/canvas/deps/surface.ts:19 (useSurfaceDepSources)                          |     5 |     4 | medium   |
| D9  | Outline Stroke can collapse the fill it creates from a vertical line                                                                                                                                      | packages/core/src/canvas/deps/pathLeaf.ts:41 (storePiece)                                   |     5 |     1 | medium   |
| D10 | One action registry change reaches devtools twice                                                                                                                                                         | packages/core/src/canvas/deps/inspection.ts:110 (useCanvasInspection)                       |     6 |     1 | low      |
| D11 | Snap probes measure screen-sized ink with the root camera instead of the child view's own camera                                                                                                          | packages/core/src/canvas/deps/snap.ts:94 (useSnapDepSource)                                 |     8 |     1 | medium   |
| D12 | Inserting on a layer with different parallax clamps against the wrong page coordinates                                                                                                                    | packages/core/src/canvas/deps/insertSite.ts:93 (insertSite)                                 |     9 |     3 | medium   |
| D13 | Transform previews leave nodes visible that a follower deletion removes on commit                                                                                                                         | packages/core/src/canvas/deps/pathEditCommits.ts:210 (createTransformPreview)               |     9 |     6 | medium   |
| D14 | A path-edit follower reads stale data previewed by an earlier transform follower                                                                                                                          | packages/core/src/canvas/deps/pathEditCommits.ts:205 (createTransformPreview)               |     9 |     5 | medium   |
| D15 | An inset can snap to a scene layer it does not paint                                                                                                                                                      | packages/core/src/canvas/deps/snap.ts:94 (useSnapDepSource)                                 |     9 |     1 | medium   |
| D16 | A data-only follower write makes later path followers read an underived pose at commit                                                                                                                    | packages/core/src/canvas/deps/pathEditCommits.ts:155 (transformOthers)                      |     9 |     1 | medium   |
| D17 | Outlining a rotated rect-kind line can lose its frame                                                                                                                                                     | packages/core/src/canvas/deps/pathLeaf.ts:48 (storePiece)                                   |    10 |     5 | medium   |
| D18 | A pinned insert can escape its container when its shown frame becomes singular                                                                                                                            | packages/core/src/canvas/deps/insertSite.ts:89 (insertSite)                                 |    10 |     1 | medium   |
| D19 | Cascaded removal can make an extension batch write to a deleted node                                                                                                                                      | packages/core/src/canvas/deps/pathEditCommits.ts:89 (otherOps)                              |    10 |     3 | medium   |
| D20 | Last Operation snapshots omit selected path-edit marks                                                                                                                                                    | packages/core/src/canvas/deps/selectionSnapshot.ts:18 (useSelectionSnapshotDepSource)       |    10 |     1 | low      |
| D21 | Showing a replacement preview without a canvas leaves the old layer attached                                                                                                                              | packages/core/src/canvas/deps/previewPaths.ts:37 (createPreviewPaths)                       |    10 |     1 | low      |
| D22 | Inserting a rotated shape can leave it completely off its page with the pasteboard disabled                                                                                                               | packages/core/src/canvas/deps/insertSite.ts:52 (ontoPage)                                   |    11 |     2 | medium   |
| D23 | A required companion reshape can be discarded while the main edit commits                                                                                                                                 | packages/core/src/canvas/deps/pathEditCommits.ts:93 (otherOps)                              |    11 |     1 | medium   |
| D24 | Mode exit skips the default tool in a shared active slot                                                                                                                                                  | packages/core/src/canvas/deps/modeDefaultTool.ts:15 (useModeDefaultToolDepSource)           |    14 |     1 | medium   |
| D25 | Transform finish reads dependent poses from before the transform                                                                                                                                          | packages/core/src/canvas/deps/pathEditCommits.ts:154 (transformOthers)                      |    14 |     1 | medium   |
