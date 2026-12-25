# diagram.layout: saturation

Repeated blind reviews of the area `diagram.layout` (19 files, 2363 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report diagram.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |       19 |  19 |       21 |  21 |   0 |      126.0 |  105.0 |    90.9% | $0.45 |    $0.03 |     2.2 |
|   3 | codex  |       11 |   1 |       22 |  12 |  10 |       26.8 |    4.8 |    20.5% | $0.33 |    $0.04 |     1.5 |
|   4 | codex  |       12 |   1 |       23 |   9 |   7 |       27.3 |    4.3 |    13.5% | $0.41 |    $0.06 |     1.7 |
|   5 | codex  |       13 |   2 |       25 |  10 |   4 |       35.0 |   10.0 |    14.6% | $0.41 |    $0.07 |     1.9 |
|   6 | codex  |       17 |   2 |       27 |   8 |   6 |       31.4 |    4.4 |     8.3% | $0.38 |    $0.08 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       25 |       27.4 |    2.4 |     5.6% |       – |
| all sources | Chao2     |         7 |       28 |        6.0 |    3.9 |     8.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | Async layout plan survives replacement of an edge by a different-ID edge between the same nodes; sameGraph accepts stale routes keyed by the removed edge | packages/diagram/src/livePlan.ts:18 (sameGraph)           |     1 |     1 | medium   |
| D2  | Negative frame count makes easedProducer never reach progress 1, never report done, and ease outside its interval                                         | packages/diagram/src/liveProducers.ts:39 (easedProducer)  |     – |     0 | low      |
| D3  | sameGraph ignores a change to an edge's named ports, so a pending layout plan routed to the old ports is still applied                                    | packages/diagram/src/livePlan.ts:18 (sameGraph)           |     1 |     1 | –        |
| D4  | Deleting a label leaves the labels it displaced at their detours                                                                                          | packages/diagram/src/labels/install.ts:159 (movingOf)     |     2 |     5 | medium   |
| D5  | A fixed label can change the cached obstacles without invalidating placement                                                                              | packages/diagram/src/labels/specLabels.ts:50 (keyOf)      |     2 |     5 | medium   |
| D6  | Live placement reads hop curves as a scrambled polyline                                                                                                   | packages/diagram/src/labels/install.ts:60 (runsOf)        |     2 |     3 | medium   |
| D7  | Live label fitting can issue a pose write for a locked label                                                                                              | packages/diagram/src/labels/fit.ts:42 (labelFitOps)       |     2 |     2 | medium   |
| D8  | A child explicitly placed at its current world position rides a moved parent                                                                              | packages/diagram/src/layoutAction.ts:153 (layoutPoses)    |     2 |     5 | medium   |
| D9  | A filtered parent move leaves its child's pose rebased into the wrong frame                                                                               | packages/diagram/src/layoutAction.ts:87 (layoutWrites)    |     2 |     2 | medium   |
| D10 | A one-shot pin iterable is consumed before later settlement passes                                                                                        | packages/diagram/src/layout.ts:249 (untilSettled)         |     2 |     5 | medium   |
| D11 | A rejected synchronous planner bypasses onError                                                                                                           | packages/diagram/src/live.ts:204 (build)                  |     2 |     2 | medium   |
| D12 | An asynchronous result can move a participant pinned while planning                                                                                       | packages/diagram/src/livePlan.ts:32 (sameGraph)           |     2 |     4 | medium   |
| D13 | A pending planner can start against a replacement scene                                                                                                   | packages/diagram/src/live.ts:209 (build)                  |     2 |     4 | medium   |
| D14 | Replacing a connector under a new id leaves a live run targeting the old id                                                                               | packages/diagram/src/livePlan.ts:18 (shapeOf)             |     2 |     5 | medium   |
| D15 | Route previews use nested endpoints' local poses as world poses                                                                                           | packages/diagram/src/liveRoutes.ts:164 (frameDeps)        |     2 |     4 | medium   |
| D16 | Resampling waypoint lists drops bends during route transitions                                                                                            | packages/diagram/src/liveRoutes.ts:60 (respread)          |     2 |     3 | medium   |
| D17 | Live layouts show locked participants moving before they snap back                                                                                        | packages/diagram/src/live.ts:174 (step)                   |     2 |     2 | medium   |
| D18 | A declared force pin keeps its last temporary drag position in the simulation                                                                             | packages/diagram/src/liveProducers.ts:94 (forceProducer)  |     2 |     3 | medium   |
| D19 | A same-station side flip drops an endpoint label's inset                                                                                                  | packages/diagram/src/labels/place.ts:137 (candidatesOf)   |     2 |     4 | medium   |
| D20 | Changing a label's text can leave a neighbor stranded after the label shrinks                                                                             | packages/diagram/src/labels/install.ts:159 (movingOf)     |     2 |     1 | medium   |
| D21 | A vertical connector can lose both adjacent placement candidates                                                                                          | packages/diagram/src/labels/place.ts:141 (candidatesOf)   |     2 |     1 | medium   |
| D22 | A pending result survives an edit to routing geometry with unchanged node boxes                                                                           | packages/diagram/src/livePlan.ts:32 (sameGraph)           |     2 |     2 | medium   |
| D23 | Removing an eased route with a missing dependency interpolates against undefined                                                                          | packages/diagram/src/liveRoutes.ts:142 (easedPaths)       |     3 |     4 | medium   |
| D24 | Removing a shape's diagram trait leaves its old obstacle in label placement decisions                                                                     | packages/diagram/src/labels/install.ts:129 (changesOf)    |     4 |     1 | medium   |
| D25 | Solid frame reads invoke the reader with two different receivers                                                                                          | packages/diagram/src/layoutFrame.ts:55 (createSolidFrame) |     5 |     2 | medium   |
| D26 | Carrying a moving envelope republishes a descendant held by another gesture                                                                               | packages/diagram/src/layoutAction.ts:159 (layoutPoses)    |     5 |     1 | medium   |
| D27 | Label placement misses obstacles moved through an ancestor                                                                                                | packages/diagram/src/labels/install.ts:128 (changesOf)    |     6 |     1 | medium   |
| D28 | A clear station can lose to a station covering another connector                                                                                          | packages/diagram/src/labels/place.ts:176 (settle)         |     6 |     1 | medium   |
| D29 | A drag can grab a label through a locked label drawn over it                                                                                              | packages/diagram/src/labelDragLayer.ts:140 (draggableAt)  |     – |     0 | medium   |
| D30 | Nested edge labels put their drag hitboxes in the parent frame                                                                                            | packages/diagram/src/labelDragLayer.ts:103 (shownLabels)  |     – |     0 | medium   |
