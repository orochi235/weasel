# diagram.labels: saturation

Repeated blind reviews of the area `diagram.labels` (17 files, 2419 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr ledger report diagram.labels` rewrites this file from the ledger.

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
|   8 | codex  |       15 |  15 |       33 |  19 |   6 |       59.3 |   26.3 |    29.0% | $0.82 |    $0.09 |     5.7 |
|   9 | codex  |       12 |   1 |       34 |   9 |  17 |       36.1 |    2.1 |     8.5% | $0.69 |    $0.11 |     5.1 |
|  10 | codex  |       16 |   3 |       37 |   8 |  12 |       39.4 |    2.4 |     6.8% | $0.70 |    $0.12 |     3.7 |
|  11 | codex  |        9 |   4 |       41 |  12 |  11 |       47.0 |    6.0 |    10.5% | $0.56 |    $0.12 |     3.3 |
|  12 | codex  |       10 |   1 |       42 |  12 |  11 |       48.0 |    6.0 |     9.6% | $0.60 |    $0.13 |     3.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       29.1 |    5.1 |     9.8% |       – |
| all sources | Chao2     |        13 |       42 |       12.0 |    6.6 |     9.8% |       – |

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
| D21 | Closing one diagram can take away another diagram's held-over picture                                                                                                                                          | packages/diagram/src/imageRelease.ts:68 (releaseHeldImage)   |     8 |     5 | medium   |
| D22 | A carried item can propose a container that the view's drop rules refuse                                                                                                                                       | packages/diagram/src/itemDropTarget.ts:75 (itemDropTargetAt) |     8 |     2 | medium   |
| D23 | Palette drops can miss a transformed target                                                                                                                                                                    | packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt) |     8 |     4 | medium   |
| D24 | A per-edge midpoint placement loses the diagram's label offset                                                                                                                                                 | packages/diagram/src/fromData.ts:68 (labelRoomOf)            |     8 |     3 | medium   |
| D25 | Rebuilding a routed data diagram drops the wire positions used to seed layout                                                                                                                                  | packages/diagram/src/fromData.ts:76 (graphEdgeOf)            |     8 |     4 | medium   |
| D26 | A grouped label projects its world anchor against a parent-local route                                                                                                                                         | packages/diagram/src/label.ts:43 (labelDerivePose)           |     8 |     5 | medium   |
| D27 | Label hit targets stay at the document position when a parent scrolls                                                                                                                                          | packages/diagram/src/labelDragLayer.ts:104 (shownLabels)     |     8 |     5 | medium   |
| D28 | Reset label can restore the diagram-wide placement instead of the one the edge had                                                                                                                             | packages/diagram/src/labelCommands.ts:23 (draggedLabels)     |     8 |     2 | medium   |
| D29 | History followers miss undo and redo in an open scene journal                                                                                                                                                  | packages/diagram/src/historySteps.ts:7 (afterHistoryStep)    |     8 |     3 | medium   |
| D30 | The drop outline for a turned container follows its bounding box                                                                                                                                               | packages/diagram/src/itemDropTarget.ts:95 (outlineOf)        |     8 |     5 | medium   |
| D31 | A split connector draws its destination label on the source page                                                                                                                                               | packages/diagram/src/label.ts:43 (labelDerivePose)           |     8 |     3 | medium   |
| D32 | Dragging an end label in DiagramView edits the middle label                                                                                                                                                    | packages/diagram/src/labelDragLayer.ts:168 (draggableAt)     |     8 |     2 | medium   |
| D33 | A lane header reports its pool as the item drop target                                                                                                                                                         | packages/diagram/src/itemDropTarget.ts:78 (itemDropTargetAt) |     8 |     4 | medium   |
| D34 | Live layout reserves the unturned dimensions of a rotated edge label                                                                                                                                           | packages/diagram/src/graph.ts:212 (buildGraph)               |     8 |     3 | medium   |
| D35 | A turned label can overlap its wire despite a positive clearance                                                                                                                                               | packages/diagram/src/label.ts:42 (labelDerivePose)           |     8 |     1 | low      |
| D36 | Layout reserves label space beside the undrawn span of a split connector                                                                                                                                       | packages/diagram/src/graph.ts:365 (layoutRoomsLabelOf)       |     9 |     2 | medium   |
| D37 | A reused explicit edge ID silently drops a distinct route                                                                                                                                                      | packages/diagram/src/fromData.ts:197 (mainSpecs)             |    10 |     2 | medium   |
| D38 | A layout plan erases persisted route hints even when it supplies no route                                                                                                                                      | packages/diagram/src/fromData.ts:226 (mainSpecs)             |    10 |     1 | medium   |
| D39 | Inserting a row can show a different slot's old image                                                                                                                                                          | packages/diagram/src/fromData.ts:123 (nodeSpecs)             |    10 |     1 | low      |
| D40 | Data diagrams drop explicitly named empty-string ports                                                                                                                                                         | packages/diagram/src/fromData.ts:81 (graphEdgeOf)            |    11 |     1 | low      |
| D41 | A label drag keeps editing against the old edge after the label is reattached                                                                                                                                  | packages/diagram/src/labelPlace.ts:55 (labelPlaceOf)         |    11 |     1 | medium   |
| D42 | Reorderable item drops use the world axis instead of the container's axis                                                                                                                                      | packages/diagram/src/itemDropTarget.ts:53 (placeAmong)       |    11 |     1 | medium   |
| D43 | Locked shapes disappear from item drop reports                                                                                                                                                                 | packages/diagram/src/itemDropTarget.ts:74 (itemDropTargetAt) |    11 |     1 | medium   |
| D44 | Carried-item preview retains a target or verdict after the scene changes                                                                                                                                       | packages/diagram/src/itemDrop.ts:128 (createItemDropAction)  |    12 |     1 | medium   |
