# diagram.waypoints: saturation

Repeated blind reviews of the area `diagram.waypoints` (20 files, 1882 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report diagram.waypoints` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.01 |    $0.15 |     0.1 |
|   3 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.01 |    $0.16 |     0.1 |
|   4 | codex  |       12 |  12 |       13 |  12 |   0 |       62.5 |   49.5 |    75.4% | $0.45 |    $0.05 |     2.0 |
|   5 | codex  |        9 |   3 |       16 |   9 |   6 |       21.4 |    5.4 |    28.1% | $0.39 |    $0.06 |     1.5 |
|   6 | codex  |        8 |   3 |       19 |  11 |   3 |       35.8 |   16.8 |    31.0% | $0.33 |    $0.07 |     1.2 |
|   7 | codex  |       12 |   2 |       21 |   8 |   7 |       24.9 |    3.9 |    14.1% | $0.52 |    $0.09 |     2.2 |
|   8 | codex  |       11 |   2 |       23 |   9 |   5 |       30.1 |    7.1 |    14.1% | $0.32 |    $0.09 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       28.5 |    6.5 |    13.5% |       – |
| all sources | Chao2     |         9 |       23 |        8.0 |    7.2 |    14.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                              | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Automatic self-loop port choice depends on port declaration order when facing normals tie, contradicting its documented order independence | packages/diagram/src/selfLoop.ts:34                                |     1 |     3 | low      |
| D2  | A left container header that fills the box gets a bottom divider                                                                           | packages/diagram/src/shape.ts:117 (dividerPath)                    |     4 |     3 | low      |
| D3  | The forest can assign a node to a parent the depth-first walk reaches later                                                                | packages/diagram/src/tree.ts:66 (forestOf)                         |     4 |     5 | medium   |
| D4  | A drag parallel to a segment can rewrite its authored route                                                                                | packages/diagram/src/waypointAction.ts:118 (waypointsAt)           |     4 |     5 | medium   |
| D5  | Layout reports use rigid composition for specs built with another composition                                                              | packages/diagram/src/sceneSync.ts:86 (diagramLayoutOf)             |     4 |     3 | medium   |
| D6  | Carrying an authored route reports it as a layout-owned route                                                                              | packages/diagram/src/sceneSync.ts:57 (routeOf)                     |     4 |     4 | medium   |
| D7  | Double-click offers to delete an automatic loop bend that immediately reappears                                                            | packages/diagram/src/waypointLayer.ts:65 (routeStateOf)            |     4 |     2 | low      |
| D8  | Pinning a segment misorders waypoints when a route revisits a point                                                                        | packages/diagram/src/waypoints.ts:168 (pinSegment)                 |     4 |     5 | medium   |
| D9  | Translating cluster endpoints leaves their authored waypoints behind                                                                       | packages/diagram/src/waypointFollower.ts:52 (followers)            |     4 |     2 | medium   |
| D10 | Nested stencil insertion ignores the chosen parent's layer                                                                                 | packages/diagram/src/stencilTool.ts:109 (builtAt)                  |     4 |     1 | low      |
| D11 | A route drag can overwrite waypoint changes made during the gesture                                                                        | packages/diagram/src/waypointAction.ts:174 (createRouteEditAction) |     4 |     5 | medium   |
| D12 | Bodies with a slot or ports row lose their divider rules                                                                                   | packages/diagram/src/shape.ts:77 (diagramShape paint)              |     4 |     1 | medium   |
| D13 | Sliding a short single-segment connector can leave no shifted segment                                                                      | packages/diagram/src/waypoints.ts:138 (dragSegment)                |     4 |     2 | medium   |
| D14 | Double-clicking a straight orthogonal run can commit a route edit without removing a jog                                                   | packages/diagram/src/waypoints.ts:196 (removeSegment)              |     5 |     2 | medium   |
| D15 | Clearing authored stops can leave the old avoidance line visible                                                                           | packages/diagram/src/waypointAction.ts:49 (routedData)             |     5 |     1 | medium   |
| D16 | Self-loops can fall back through the node despite having a usable port pair                                                                | packages/diagram/src/selfLoop.ts:55 (selfLoop)                     |     5 |     3 | medium   |
| D17 | Moving both ends of a hand-routed edge loses the waypoint translation on data round-trip                                                   | packages/diagram/src/sceneSync.ts:127 (changes)                    |     6 |     1 | medium   |
| D18 | A stencil placed by click under a rotated parent inherits the parent's rotation, while a drag preserves its world-space orientation        | packages/diagram/src/stencil.ts:56 (placedBounds)                  |     6 |     1 | low      |
| D19 | The waypoint follower drops parent changes when the stored pose is unchanged                                                               | packages/diagram/src/waypointFollower.ts:70 (movedBy)              |     6 |     2 | medium   |
| D20 | Stencil rows can land off the body inside a rotated container                                                                              | packages/diagram/src/stencil.ts:96 (stencilInsertOps)              |     7 |     1 | medium   |
| D21 | The stencil insert dep reports success after a rejected batch                                                                              | packages/diagram/src/stencilTool.ts:140 (useStencilInsert)         |     7 |     1 | medium   |
| D22 | Pinning a short single-segment avoid route creates coincident waypoints                                                                    | packages/diagram/src/waypoints.ts:165 (pinSegment)                 |     8 |     1 | medium   |
| D23 | Coincident stops produce an insertion handle on top of a waypoint                                                                          | packages/diagram/src/waypoints.ts:84 (routeHandles)                |     8 |     1 | low      |
