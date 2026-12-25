# core.interactions.gestures.shared: saturation

Repeated blind reviews of the area `core.interactions.gestures.shared` (6 files, 691 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report core.interactions.gestures.shared` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       21.0 |   12.0 |    28.7% |       – |
| all sources | Chao2     |         8 |       11 |        7.0 |   24.5 |    36.6% |       – |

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
