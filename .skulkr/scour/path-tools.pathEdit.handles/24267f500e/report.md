# path-tools.pathEdit.handles: saturation

Repeated blind reviews of the area `path-tools.pathEdit.handles` (10 files, 972 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report path-tools.pathEdit.handles` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.38 |    $0.06 |     1.8 |
|   3 | codex  |        6 |   0 |        9 |   3 |   6 |        9.5 |    0.5 |     6.7% | $0.32 |    $0.09 |     1.5 |
|   4 | codex  |        7 |   4 |       13 |   7 |   3 |       19.1 |    6.1 |    24.7% | $0.35 |    $0.09 |     1.6 |
|   5 | codex  |        5 |   1 |       14 |   6 |   5 |       16.9 |    2.9 |    15.7% | $0.36 |    $0.11 |     1.7 |
|   6 | codex  |        7 |   1 |       15 |   6 |   4 |       18.8 |    3.8 |    13.9% | $0.41 |    $0.13 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       16 |       21.3 |    5.3 |    16.8% |       – |
| all sources | Chao2     |         7 |       16 |        6.0 |    5.3 |    16.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A throwing drag-extension end callback stops the loop, so later extensions are never told the drag ended and keep their state or subscriptions                         | packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts:66                                       |     – |     0 | low      |
| D2  | An extension that throws while an anchor drag is starting leaves earlier extensions' drags started and never ended, so they keep gesture state or an open snap session | packages/path-tools/src/pathEdit/editAnchors/extensionDrags.ts:23                                       |     1 |     4 | low      |
| D3  | A drag can grab an anchor on a different path from the one pressed                                                                                                     | packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:294 (editAnchorsAction.invoker.start)       |     2 |     2 | medium   |
| D4  | Grabbing an anchor or control off center shifts it by the grab offset                                                                                                  | packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:351 (move)                                  |     2 |     5 | medium   |
| D5  | The angle-lock guide marks positions the handle cannot reach                                                                                                           | packages/path-tools/src/pathEdit/editAnchors/handleDrag.ts:51 (lockHandle)                              |     2 |     1 | low      |
| D6  | Holding both handle locks can still reshape the curve                                                                                                                  | packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:236 (moveHandle)                            |     2 |     5 | medium   |
| D7  | Releasing an anchor drag can overwrite path changes made during the drag                                                                                               | packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:386 (editAnchorsAction.invoker.start onEnd) |     2 |     2 | medium   |
| D8  | Insert anchor is enabled without the position it needs to run                                                                                                          | packages/path-tools/src/pathEdit/insertPathAnchor.ts:54 (insertPathAnchorAction.enabled)                |     2 |     3 | low      |
| D9  | The path preview loses per-anchor stroke widths while thinning anchors                                                                                                 | packages/path-tools/src/pathEdit/editAnchors/preview.ts:85 (createPathEditPreview)                      |     2 |     3 | medium   |
| D10 | A stale constraint selection can delete a different constraint after undo                                                                                              | packages/path-tools/src/pathEdit/pathEditMarks.ts:32 (selectedMarkDelete)                               |     2 |     2 | medium   |
| D11 | An error thrown by snap teardown when a drag ends skips every extension's teardown                                                                                     | packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:359 (editAnchorsAction.invoker.start)       |     4 |     1 | low      |
| D12 | A stale affordance can drag a different anchor after the path has been edited                                                                                          | packages/path-tools/src/pathEdit/editAnchors/editAnchors.ts:303 (editAnchorsAction.invoker.start)       |     4 |     1 | medium   |
| D13 | Insert anchor claims clicks that the path extension rejects                                                                                                            | packages/path-tools/src/pathEdit/insertPathAnchor.ts:51 (insertPathAnchorAction.enabled)                |     4 |     1 | medium   |
| D14 | Constraint-link removals are missing from the drag preview                                                                                                             | packages/path-tools/src/pathEdit/editAnchors/preview.ts:122 (createPathEditPreview)                     |     4 |     2 | medium   |
| D15 | Alt-click tests the spiro control polygon for a segment instead of the visible curve                                                                                   | packages/path-tools/src/pathEdit/insertPathAnchor.ts:40 (insertPathAnchorAction)                        |     5 |     1 | medium   |
| D16 | Double-click release can open a different path from the one pressed                                                                                                    | packages/path-tools/src/pathEdit/enterPathEdit.ts:64 (enterPathEditAction)                              |     6 |     1 | medium   |
