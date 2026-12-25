# diagram.labels: saturation

Repeated blind reviews of the area `diagram.labels` (16 files, 2419 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.58). The next defect should cost about $0.17. `skulkr scour report diagram.labels` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.13 |    $0.13 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.13 |    $0.27 |     0.1 |
|   3 | codex  |        9 |   9 |       10 |   9 |   1 |       22.0 |   12.0 |    73.6% | $0.39 |    $0.07 |     1.6 |
|   4 | codex  |        6 |   1 |       11 |   5 |   6 |       12.6 |    1.6 |    16.3% | $0.33 |    $0.09 |     1.1 |
|   5 | codex  |        8 |   4 |       15 |   7 |   6 |       18.3 |    3.3 |    19.6% | $0.37 |    $0.09 |     1.6 |
|   6 | codex  |        8 |   2 |       17 |   8 |   3 |       25.9 |    8.9 |    21.1% | $0.37 |    $0.10 |     1.5 |
|   7 | codex  |       12 |   1 |       18 |   4 |   6 |       19.1 |    1.1 |     5.9% | $0.40 |    $0.12 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       18.3 |    1.3 |     5.7% |       – |
| all sources | Chao2     |         8 |       18 |        7.0 |    1.4 |     6.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                         | where                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------:|------:|----------|
| D1  | Item drop reuses a cached canDrop verdict from a different pointer position within the same target, container and insertion index, so a drop is accepted at a refused position (or refused at an accepted one) | packages/diagram/src/itemDrop.ts:105                         |     1 |     2 | medium   |
| D2  | Initial layout reserves route space for authored waypoints                                                                                                                                                     | packages/diagram/src/fromData.ts:73 (graphEdgeOf)            |     3 |     4 | medium   |
| D3  | Edges crossing a container boundary reserve label space that their labels cannot use                                                                                                                           | packages/diagram/src/fromData.ts:294 (layOut)                |     3 |     3 | medium   |
| D4  | Relayout reserves a label rank for an obstacle-avoiding connector                                                                                                                                              | packages/diagram/src/graph.ts:191 (buildGraph)               |     3 |     4 | medium   |
| D5  | Edges with different endpoint labels can silently collapse into one                                                                                                                                            | packages/diagram/src/fromData.ts:193 (mainSpecs)             |     3 |     3 | medium   |
| D6  | Reset label moves dragged endpoint text to the middle                                                                                                                                                          | packages/diagram/src/labelCommands.ts:18 (draggedLabels)     |     3 |     4 | medium   |
| D7  | Header clicks on a rotated body test the wrong edge                                                                                                                                                            | packages/diagram/src/headerClick.ts:16 (onHeaderBand)        |     3 |     4 | medium   |
| D8  | An explained refusal over bare canvas gives no feedback                                                                                                                                                        | packages/diagram/src/itemDrop.ts:114 (createItemDropAction)  |     3 |     4 | low      |
| D9  | Drop index can put a pointer above a member after that member                                                                                                                                                  | packages/diagram/src/itemDropTarget.ts:43 (placeAmong)       |     3 |     2 | low      |
| D10 | A failed replacement can carry a released fallback into the next image swap                                                                                                                                    | packages/diagram/src/imageRelease.ts:23 (withPreviousImages) |     3 |     1 | low      |
| D11 | Reset label is enabled for author-supplied label placements that were never dragged                                                                                                                            | packages/diagram/src/labelCommands.ts:18 (draggedLabels)     |     4 |     1 | medium   |
| D12 | Dropping over a container header reports bare canvas                                                                                                                                                           | packages/diagram/src/itemDropTarget.ts:58 (itemDropTargetAt) |     5 |     2 | medium   |
| D13 | A drag can grab a label through a locked label drawn over it                                                                                                                                                   | packages/diagram/src/labelDragLayer.ts:140 (draggableAt)     |     5 |     2 | medium   |
| D14 | Releasing a shared runtime image retires the other view's source                                                                                                                                               | packages/diagram/src/imageRelease.ts:69 (useReleasedImages)  |     5 |     3 | medium   |
| D15 | Layered layout overwrites an explicitly authored label station                                                                                                                                                 | packages/diagram/src/fromData.ts:66 (labelRoomOf)            |     5 |     1 | medium   |
| D16 | A hidden or locked label can take the only layout slot for a visible editable label                                                                                                                            | packages/diagram/src/graph.ts:198 (buildGraph)               |     6 |     2 | medium   |
| D17 | Nested edge labels put their drag hitboxes in the parent frame                                                                                                                                                 | packages/diagram/src/labelDragLayer.ts:103 (shownLabels)     |     6 |     2 | medium   |
| D18 | Cyclic parent references hang buildGraph                                                                                                                                                                       | packages/diagram/src/graph.ts:276 (outermostRegions)         |     7 |     1 | low      |
| D19 | A drag can grab a label through a locked label drawn over it                                                                                                                                                   | packages/diagram/src/labelDragLayer.ts:140 (draggableAt)     |     – |     0 | medium   |
| D20 | Nested edge labels put their drag hitboxes in the parent frame                                                                                                                                                 | packages/diagram/src/labelDragLayer.ts:103 (shownLabels)     |     – |     0 | medium   |
