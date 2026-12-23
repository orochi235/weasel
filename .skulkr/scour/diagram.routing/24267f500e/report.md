# diagram.routing: saturation

Repeated blind reviews of the area `diagram.routing` (18 files, 1865 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.50. `skulkr scour report diagram.routing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       12 |  12 |       13 |  13 |   0 |       52.0 |   39.0 |    85.7% | $0.44 |    $0.04 |     1.9 |
|   3 | codex  |       13 |   5 |       18 |  10 |   8 |       22.2 |    4.2 |    21.4% | $0.45 |    $0.06 |     2.7 |
|   4 | codex  |        9 |   1 |       19 |   8 |   6 |       23.0 |    4.0 |    15.2% | $0.40 |    $0.08 |     1.8 |
|   5 | codex  |       10 |   0 |       19 |   6 |   5 |       21.9 |    2.9 |     9.4% | $0.37 |    $0.09 |     1.7 |
|   6 | codex  |        8 |   0 |       19 |   5 |   4 |       21.6 |    2.6 |     7.1% | $0.34 |    $0.11 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       19.6 |    1.6 |     5.1% |       – |
| all sources | Chao2     |         7 |       20 |        6.0 |    3.9 |     9.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                    | where                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | A locked connector keeps its old route but is still added to the ownership set, so its layout-positioned label takes the point from the rejected route and can move off the old connector | packages/diagram/src/routeWrites.ts:60                                |     – |     0 | low      |
| D2  | Waypoint removal hit check converts the screen-pixel handle radius with horizontal scale only, so under non-uniform zoom it rejects double-clicks inside the visible handle               | packages/diagram/src/routeCommands.ts:50                              |     1 |     1 | low      |
| D3  | Reconnect anchors a fixed multi-site port at its primary site                                                                                                                             | packages/diagram/src/reconnect.ts:121 (fixedEndOf)                    |     2 |     5 | medium   |
| D4  | Orthogonal edges can enter through the back of a named port                                                                                                                               | packages/diagram/src/routers.ts:47 (orthogonal)                       |     2 |     5 | medium   |
| D5  | Router commands allow a connector marked locked by the participant source                                                                                                                 | packages/diagram/src/routerCommands.ts:76 (routerPlan)                |     2 |     4 | medium   |
| D6  | Layered port selection skips an available compass port                                                                                                                                    | packages/diagram/src/route.ts:114 (layeredPorts)                      |     2 |     4 | medium   |
| D7  | Sliding a framed reorder item displaces its children twice                                                                                                                                | packages/diagram/src/reorderSlide.ts:56 (slideOthers)                 |     2 |     5 | medium   |
| D8  | A synchronous reorder commit keeps obsolete preview poses over the new order                                                                                                              | packages/diagram/src/reorder.ts:200 (createReorderAction)             |     2 |     4 | medium   |
| D9  | Reorder keeps an obsolete permission verdict through release                                                                                                                              | packages/diagram/src/reorder.ts:173 (createReorderAction)             |     2 |     2 | medium   |
| D10 | Renderer measurement gives a multiline row one line of height                                                                                                                             | packages/diagram/src/rendererMeasure.ts:18 (rendererMeasure)          |     2 |     4 | medium   |
| D11 | Layout can write one label's reserved position onto another label                                                                                                                         | packages/diagram/src/routeWrites.ts:73 (routeWrites)                  |     2 |     2 | medium   |
| D12 | Route removal can fall through to an obscured connector                                                                                                                                   | packages/diagram/src/routeCommands.ts:77 (createRemoveWaypointAction) |     2 |     1 | medium   |
| D13 | Reconnect uses the registry default instead of an edge's own router for its preview                                                                                                       | packages/diagram/src/reconnect.ts:182 (createReconnectAction)         |     2 |     2 | medium   |
| D14 | Curved routes can reverse at the middle of an axis-aligned waypoint jog                                                                                                                   | packages/diagram/src/routers.ts:190 (through)                         |     2 |     1 | low      |
| D15 | An aligned orthogonal connector bypasses perpendicular port normals                                                                                                                       | packages/diagram/src/routers.ts:47 (orthogonal)                       |     3 |     2 | medium   |
| D16 | Reconnecting an edge that becomes locked during the drag throws on release                                                                                                                | packages/diagram/src/reconnect.ts:100 (commitReconnectToScene)        |     3 |     1 | medium   |
| D17 | Rotated port normals produce snap guides off the port's axis                                                                                                                              | packages/diagram/src/routeSnapSource.ts:29 (portAxes)                 |     3 |     3 | medium   |
| D18 | A reorder can commit on a release outside its handoff region                                                                                                                              | packages/diagram/src/reorder.ts:185 (createReorderAction)             |     3 |     3 | medium   |
| D19 | A connector drawn straight with an unknown router has no active router command                                                                                                            | packages/diagram/src/routerCommands.ts:72 (selectedEdges)             |     3 |     3 | low      |
| D20 | Layout writes a region's compass port onto an endpoint inside it                                                                                                                          | packages/diagram/src/routeWrites.ts:67 (routeWrites)                  |     4 |     1 | medium   |
