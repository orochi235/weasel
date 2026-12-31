# core.interactions.gestures.shared: saturation

Repeated blind reviews of the area `core.interactions.gestures.shared` (7 files, 691 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr ledger report core.interactions.gestures.shared` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.18 |     0.2 |
|   3 | codex  |        3 |   3 |        5 |   5 |   0 |       11.7 |    6.7 |    80.0% | $0.26 |    $0.12 |     0.9 |
|   4 | codex  |        5 |   3 |        8 |   6 |   2 |       14.8 |    6.8 |    49.1% | $0.33 |    $0.12 |     1.4 |
|   5 | codex  |        2 |   0 |        8 |   5 |   2 |       13.0 |    5.0 |    34.7% | $0.29 |    $0.15 |     1.2 |
|   6 | codex  |        3 |   0 |        8 |   5 |   0 |       16.3 |    8.3 |    30.3% | $0.30 |    $0.19 |     1.2 |
|   7 | codex  |        6 |   3 |       11 |   8 |   0 |       35.0 |   24.0 |    36.4% | $0.34 |    $0.17 |     1.4 |
|   8 | codex  |        2 |   2 |       13 |  10 |   0 |       52.4 |   39.4 |    42.1% | $0.42 |    $0.18 |     2.3 |
|   9 | codex  |        5 |   5 |       18 |  14 |   1 |       58.4 |   40.4 |    47.4% | $0.48 |    $0.15 |     2.8 |
|  10 | codex  |        4 |   3 |       21 |  16 |   2 |       78.6 |   57.6 |    47.2% | $0.47 |    $0.15 |     4.6 |
|  11 | codex  |        4 |   2 |       23 |  17 |   1 |       84.8 |   61.8 |    44.2% | $0.38 |    $0.16 |     4.4 |
|  12 | codex  |        3 |   0 |       23 |  15 |   3 |       57.4 |   34.4 |    34.5% | $0.42 |    $0.18 |     3.4 |
|  13 | codex  |        3 |   1 |       24 |  14 |   5 |       42.1 |   18.1 |    29.4% | $0.41 |    $0.18 |     2.7 |
|  14 | codex  |        7 |   2 |       26 |  13 |   7 |       37.2 |   11.2 |    23.1% | $0.58 |    $0.19 |     4.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       15 |       16.5 |    1.5 |    11.0% |       – |
| all sources | Chao2     |        15 |       26 |       14.0 |   11.3 |    23.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                        | where                                                                                                    | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | screenTolerance applies the parallax plane factor on top of an already plane-derived view scale, so tolerances under inPlane are scaled twice | packages/core/src/interactions/gestures/shared/screenTolerance.ts:16 (screenTolerance)                   |     1 |     1 | medium   |
| D2  | Returned resize handles share the canonical table's mutable anchor object, so editing one corrupts later resize anchors globally              | packages/core/src/interactions/gestures/resizeHandles.ts:143                                             |     2 |     1 | p3       |
| D3  | Auto origin translation drops extra fields from rectangular poses                                                                             | packages/core/src/interactions/gestures/shared/originProjection.ts:34 (AUTO_ORIGIN_PROJECTION.translate) |     3 |     4 | medium   |
| D4  | Skew can hide edge handles on a box whose screen sides clear the size threshold                                                               | packages/core/src/interactions/gestures/resizeHandles.ts:98 (edgeHandlesFit)                             |     3 |     1 | low      |
| D5  | onSettled documentation excludes behaviors that actually receive the callback                                                                 | packages/core/src/interactions/gestures/types.ts:125 (ActionBehavior.onSettled)                          |     3 |     5 | low      |
| D6  | ResizeHandleAnchor's type allows writes to handle entries, but the table is frozen, so those writes throw at runtime                          | packages/core/src/interactions/gestures/resizeHandles.ts:22 (ResizeHandleAnchor)                         |     4 |     4 | low      |
| D7  | GestureContext.current is documented as the running pose but leaves out changes made by earlier move behaviors                                | packages/core/src/interactions/gestures/types.ts:37 (GestureContext.current)                             |     4 |     1 | medium   |
| D8  | BehaviorEnd.answered can be true for the first behavior, which no earlier behavior could have answered                                        | packages/core/src/interactions/gestures/types.ts:140 (BehaviorEnd)                                       |     4 |     1 | low      |
| D9  | A polygon discriminator on a pose overrides a valid x/y origin in automatic origin lookup                                                     | packages/core/src/interactions/gestures/shared/originProjection.ts:26 (AUTO_ORIGIN_PROJECTION.getOrigin) |     7 |     1 | medium   |
| D10 | Insert behaviors can receive an undefined adapter through the required GestureContext.adapter field                                           | packages/core/src/interactions/gestures/types.ts:82 (GestureContext.adapter)                             |     7 |     1 | medium   |
| D11 | GestureContext.origin is typed/documented as holding a pose for every dragged id, but resize constraints can find entries missing             | packages/core/src/interactions/gestures/types.ts:31 (GestureContext.origin)                              |     7 |     1 | low      |
| D12 | Clone behaviors accept a transient commit preference that the action ignores                                                                  | packages/core/src/interactions/gestures/types.ts:353 (CloneBehavior)                                     |     8 |     5 | low      |
| D13 | A path-only origin projection typechecks on a mixed scene and throws when a plain rectangle is dragged                                        | packages/core/src/interactions/gestures/shared/originProjection.ts:9 (OriginProjection)                  |     8 |     1 | medium   |
| D14 | Edge resize handles can appear on a collapsed target after zooming                                                                            | packages/core/src/interactions/gestures/resizeHandles.ts:103 (edgeHandlesFit)                            |     9 |     2 | low      |
| D15 | The rectangular origin projection drops the pose type from its return signature                                                               | packages/core/src/interactions/gestures/shared/originProjection.ts:15 (RECT_ORIGIN_PROJECTION)           |     9 |     2 | low      |
| D16 | The automatic path origin disagrees with the explicit path projection for flipped rectangles                                                  | packages/core/src/interactions/gestures/shared/originProjection.ts:35 (AUTO_ORIGIN_PROJECTION.getOrigin) |     9 |     3 | medium   |
| D17 | Resize constraints can return frame changes the resize discards                                                                               | packages/core/src/interactions/gestures/types.ts:181 (ResizeMoveResult.pose)                             |     9 |     2 | medium   |
| D18 | Lasso-select behaviors accept a transient history option that the action ignores                                                              | packages/core/src/interactions/gestures/types.ts:322 (LassoSelectBehavior)                               |     9 |     4 | low      |
| D19 | The default origin projection moves a polygon's extra coordinates instead of its outline                                                      | packages/core/src/interactions/gestures/shared/originProjection.ts:43 (AUTO_ORIGIN_PROJECTION.translate) |    10 |     2 | low      |
| D20 | An insert behavior's empty commit claim settles as a failed commit                                                                            | packages/core/src/interactions/gestures/types.ts:58 (ActionBehavior.onSettled)                           |    10 |     2 | low      |
| D21 | MoveEnd.translateOps accepts an unselected ancestor as a dragged root                                                                         | packages/core/src/interactions/gestures/types.ts:124 (MoveEnd.translateOps)                              |    10 |     2 | medium   |
| D22 | Resize hits expose a frozen shared anchor as writable scratch, so writes the type allows throw at runtime                                     | packages/core/src/interactions/gestures/resizeHandles.ts:67 (frozenTable)                                |    11 |     2 | medium   |
| D23 | Reusing a typed move callback for clone silently drops its cursor and overlays                                                                | packages/core/src/interactions/gestures/types.ts:343 (CloneBehaviorResult)                               |    11 |     1 | low      |
| D24 | Resize constraints can require pose fields the resize action never supplies                                                                   | packages/core/src/interactions/gestures/types.ts:188 (BoundsConstraint)                                  |    13 |     1 | medium   |
| D25 | Move release documentation promises a separate last-move pointer                                                                              | packages/core/src/interactions/gestures/types.ts:125 (MoveEnd.pointer)                                   |    14 |     1 | low      |
| D26 | Clone placement leaves its required parallax coordinate space unspecified                                                                     | packages/core/src/interactions/gestures/types.ts:359 (CloneEnd.copyOps)                                  |    14 |     1 | low      |
