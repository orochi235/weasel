# core.interactions.gestures.drags: saturation

Repeated blind reviews of the area `core.interactions.gestures.drags` (10 files, 928 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report core.interactions.gestures.drags` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.40 |    $0.05 |     1.3 |
|   3 | codex  |        8 |   2 |       14 |   9 |   5 |       19.4 |    5.4 |    30.5% | $0.36 |    $0.07 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       13 |       16.2 |    3.2 |    19.8% |       – |
| all sources | Chao2     |         4 |       16 |        3.0 |    9.1 |    40.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Canceling in onGestureStart still calls onStart with cleared state, so reading ctx.scratch throws           | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:124                    |     – |     0 | medium   |
| D2  | A custom drag ghost keeps pointer events, so it intercepts elementFromPoint and steals its own drop         | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:123                    |     – |     0 | medium   |
| D3  | Canceling the gesture inside thresholdReached still marks it active and calls onActivate with cleared state | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts (move)                 |     1 |     1 | low      |
| D4  | Canceling from onGestureStart throws in both spatial drag hooks                                             | packages/core/src/interactions/gestures/dragRect/dragRect.ts:172 (useDragRect)            |     2 |     2 | medium   |
| D5  | Replacing a pending drag's options can leave it permanently pending                                         | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:130 (useDragGesture)   |     2 |     1 | low      |
| D6  | Ending from onGestureStart reports the origin instead of the press position                                 | packages/core/src/interactions/gestures/dragRect/dragRect.ts:146 (useDragRect)            |     2 |     1 | low      |
| D7  | Controller reports an active drag during its own termination callback                                       | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:152 (useDragGesture)   |     2 |     1 | low      |
| D8  | A canceled drag can leave document listeners behind indefinitely                                            | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:164 (afterRelease)     |     2 |     2 | medium   |
| D9  | Nested drag handles both claim the same press                                                               | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:197 (useDragHandle)    |     2 |     1 | medium   |
| D10 | Removing a hovered drop zone leaves its hover state latched                                                 | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:24 (dropZones)         |     2 |     2 | medium   |
| D11 | Synchronous source removal during ghost creation strands the global drag                                    | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:224 (useDragHandle)    |     2 |     2 | medium   |
| D12 | An ineligible second drag suppresses a click without starting a ghost                                       | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:223 (useDragHandle)    |     2 |     1 | low      |
| D13 | A hit-testable ghost descendant intercepts drop-zone lookup                                                 | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:120 (beginPointerDrag) |     2 |     2 | medium   |
| D14 | Default ghosts double-count border and padding on content-box handles                                       | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:59 (defaultGhost)      |     2 |     1 | low      |
| D15 | A pending drag reports a successful commit on release                                                       | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:156 (useDragGesture)   |     3 |     1 | medium   |
| D16 | The threshold-crossing move never updates drop-zone hover                                                   | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:224 (useDragHandle)    |     3 |     1 | medium   |
