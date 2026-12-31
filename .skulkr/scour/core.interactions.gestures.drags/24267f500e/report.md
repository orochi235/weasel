# core.interactions.gestures.drags: saturation

Repeated blind reviews of the area `core.interactions.gestures.drags` (16 files, 928 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D40 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr ledger report core.interactions.gestures.drags` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.40 |    $0.05 |     1.3 |
|   3 | codex  |        8 |   2 |       14 |   9 |   5 |       19.4 |    5.4 |    30.5% | $0.36 |    $0.07 |     0.9 |
|   4 | codex  |       11 |  11 |       25 |  20 |   5 |       55.0 |   30.0 |    57.1% | $0.37 |    $0.05 |     3.1 |
|   5 | codex  |        9 |   4 |       29 |  18 |  11 |       40.8 |   11.8 |    34.5% | $0.40 |    $0.06 |     3.4 |
|   6 | codex  |       12 |   3 |       32 |  17 |  10 |       44.0 |   12.0 |    26.5% | $0.50 |    $0.07 |     4.1 |
|   7 | codex  |       12 |   4 |       36 |  20 |   8 |       57.4 |   21.4 |    27.1% | $0.44 |    $0.07 |     2.5 |
|   8 | codex  |        9 |   1 |       37 |  20 |   8 |       58.9 |   21.9 |    24.3% | $0.34 |    $0.08 |     1.8 |
|   9 | codex  |        7 |   7 |       44 |  27 |   8 |       84.5 |   40.5 |    31.0% | $0.41 |    $0.08 |     2.8 |
|  10 | codex  |       11 |   5 |       49 |  26 |  14 |       70.7 |   21.7 |    25.2% | $0.46 |    $0.08 |     3.1 |
|  11 | codex  |        9 |   3 |       52 |  27 |  12 |       79.6 |   27.6 |    24.6% | $0.38 |    $0.08 |     2.3 |
|  12 | codex  |       12 |   5 |       57 |  30 |  12 |       91.4 |   34.4 |    24.7% | $0.48 |    $0.08 |     3.5 |
|  13 | codex  |       11 |   1 |       58 |  29 |  10 |       96.8 |   38.8 |    22.1% | $0.42 |    $0.09 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       37.2 |   16.2 |    16.2% |       – |
| all sources | Chao2     |        14 |       60 |       13.0 |   44.6 |    23.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                                                                | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Canceling in onGestureStart still calls onStart with cleared state, so reading ctx.scratch throws               | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:124                               |     – |     0 | medium   |
| D2  | A custom drag ghost keeps pointer events, so it intercepts elementFromPoint and steals its own drop             | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:123                               |     – |     0 | medium   |
| D3  | Canceling the gesture inside thresholdReached still marks it active and calls onActivate with cleared state     | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts (move)                            |     1 |     1 | low      |
| D4  | Canceling from onGestureStart throws in both spatial drag hooks                                                 | packages/core/src/interactions/gestures/dragRect/dragRect.ts:172 (useDragRect)                       |     2 |     2 | medium   |
| D5  | Replacing a pending drag's options can leave it permanently pending                                             | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:130 (useDragGesture)              |     2 |     1 | low      |
| D6  | Ending from onGestureStart reports the origin instead of the press position                                     | packages/core/src/interactions/gestures/dragRect/dragRect.ts:146 (useDragRect)                       |     2 |     1 | low      |
| D7  | Controller reports an active drag during its own termination callback                                           | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:152 (useDragGesture)              |     2 |     1 | low      |
| D8  | A canceled drag can leave document listeners behind indefinitely                                                | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:164 (afterRelease)                |     2 |     2 | medium   |
| D9  | Nested drag handles both claim the same press                                                                   | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:197 (useDragHandle)               |     2 |     1 | medium   |
| D10 | Removing a hovered drop zone leaves its hover state latched                                                     | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:24 (dropZones)                    |     2 |     2 | medium   |
| D11 | Synchronous source removal during ghost creation strands the global drag                                        | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:224 (useDragHandle)               |     2 |     2 | medium   |
| D12 | An ineligible second drag suppresses a click without starting a ghost                                           | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:223 (useDragHandle)               |     2 |     1 | low      |
| D13 | A hit-testable ghost descendant intercepts drop-zone lookup                                                     | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:120 (beginPointerDrag)            |     2 |     2 | medium   |
| D14 | Default ghosts double-count border and padding on content-box handles                                           | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:59 (defaultGhost)                 |     2 |     1 | low      |
| D15 | A pending drag reports a successful commit on release                                                           | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:156 (useDragGesture)              |     3 |     1 | medium   |
| D16 | The threshold-crossing move never updates drop-zone hover                                                       | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:224 (useDragHandle)               |     3 |     1 | medium   |
| D17 | Assigning a drag callback context field throws because the fields are getter-only                               | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:81 (ctxOf)                        |     4 |     5 | medium   |
| D18 | Typed drag scratch can start as an empty object that does not match its declared type                           | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:112 (useDragGesture)              |     4 |     5 | medium   |
| D19 | Rectangle callback context exposes getter-only fields as writable                                               | packages/core/src/interactions/gestures/dragRect/dragRect.ts:75 (rectCtx)                            |     4 |     1 | medium   |
| D20 | Rectangle and radial hooks accept typed scratch with no matching initializer                                    | packages/core/src/interactions/gestures/dragRect/dragRect.ts:123 (useDragRect)                       |     4 |     3 | medium   |
| D21 | A second finger's tap is swallowed by the first finger's drag                                                   | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:267 (useDragHandle)               |     4 |     5 | medium   |
| D22 | Unmounting a dragged row can leave document listeners indefinitely                                              | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:283 (useDragHandle)               |     4 |     1 | medium   |
| D23 | Drop zones inside a shadow root never receive drops                                                             | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:38 (findZone)                     |     4 |     5 | medium   |
| D24 | Ghost position keeps using the portal host's geometry from the first move                                       | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:131 (beginPointerDrag)            |     4 |     2 | medium   |
| D25 | Rotated portal hosts inflate the default ghost's dimensions                                                     | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:72 (defaultGhost)                 |     4 |     2 | low      |
| D26 | Unmount cancellation can leave a newly started drag active                                                      | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:176 (useDragGesture)              |     4 |     5 | medium   |
| D27 | In-place corner edits leave the rectangle overlay internally inconsistent                                       | packages/core/src/interactions/gestures/dragRect/dragRect.ts:75 (rectCtx)                            |     4 |     1 | medium   |
| D28 | Canceled drags retain the source and document listeners after an unseen release                                 | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (afterRelease)                |     5 |     4 | medium   |
| D29 | The post-cancel guard misses a release while another mouse button remains down                                  | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:196 (afterRelease)                |     5 |     1 | low      |
| D30 | Drag release can click the source and destination's common ancestor                                             | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:275 (useDragHandle)               |     5 |     3 | medium   |
| D31 | Default drag ghosts can take keyboard focus                                                                     | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:57 (defaultGhost)                 |     5 |     3 | medium   |
| D32 | Native image and link drags can cancel the pointer drag                                                         | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:289 (useDragHandle)               |     6 |     1 | medium   |
| D33 | A competing press can consume Escape without canceling the visible drag                                         | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:265 (useDragHandle)               |     6 |     1 | low      |
| D34 | Resize constraints can mutate the action's selection snapshot                                                   | packages/core/src/interactions/gestures/contexts.ts:133 (ResizeGestureContext)                       |     6 |     1 | medium   |
| D35 | Moving from onGestureStart leaves the rectangle and radial overlays at the press                                | packages/core/src/interactions/gestures/dragRect/dragRect.ts:132 (useDragRect)                       |     7 |     1 | low      |
| D36 | A detached winning drop zone can hide an eligible enclosing zone                                                | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:44 (findZone)                     |     7 |     1 | low      |
| D37 | The public current-pose contract disagrees across move, clone, and rotate                                       | packages/core/src/interactions/gestures/contexts.ts:91 (GestureContext.current)                      |     7 |     2 | medium   |
| D38 | A custom ghost starts from its normal layout position instead of the pointer coordinate origin                  | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:134 (beginPointerDrag)            |     7 |     1 | medium   |
| D39 | The first radial overlay shares its mutable center object with the live drag, so mutating one changes the other | packages/core/src/interactions/gestures/dragRadial/dragRadial.ts:120 (useDragRadial)                 |     8 |     1 | low      |
| D40 | Mutating a reused pointer sample also moves the saved press point                                               | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:123 (useDragGesture.start)        |     9 |     5 | medium   |
| D41 | A scratch initializer that unmounts the hook can leave a drag open                                              | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:120 (useDragGesture.start)        |     9 |     4 | low      |
| D42 | Drag points on a rotated surface use the wrong local coordinates                                                | packages/core/src/interactions/gestures/dragGesture/dragPointOf.ts:20 (dragPointOf)                  |     9 |     4 | medium   |
| D43 | A custom ghost with a noncentral transform origin misses the pointer                                            | packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:73 (positionGhost)                  |     9 |     5 | medium   |
| D44 | Cloned size constraints can override the default ghost's measured dimensions                                    | packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:31 (defaultGhost)                   |     9 |     3 | low      |
| D45 | Controls inside an open shadow root can start a drag on their containing card                                   | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:143 (useDragHandle.onPointerDown) |     9 |     4 | medium   |
| D46 | Throwing during ghost creation leaves a spent press session listening                                           | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:190 (useDragHandle.onPointerDown) |     9 |     3 | low      |
| D47 | The default ghost drops the drawn pixels of a canvas                                                            | packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:23 (defaultGhost)                   |    10 |     1 | medium   |
| D48 | Lasso behavior types allow edits that split the two Shift decisions                                             | packages/core/src/interactions/gestures/contexts.ts:179 (LassoSelectGestureContext)                  |    10 |     1 | low      |
| D49 | A default ghost can change the source form's validity                                                           | packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:26 (defaultGhost)                   |    10 |     2 | low      |
| D50 | Radial callback snapshots keep mutable modifier input by reference                                              | packages/core/src/interactions/gestures/dragRadial/dragRadial.ts:102 (useDragRadial.buildCtx)        |    10 |     1 | low      |
| D51 | GestureFrames documents parallax conversion as identity under identity pose composition                         | packages/core/src/interactions/gestures/frames.ts:8 (GestureFrames)                                  |    10 |     3 | low      |
| D52 | Behavior contexts let callbacks overwrite engine-owned pose maps                                                | packages/core/src/interactions/gestures/contexts.ts:81 (GestureContext)                              |    11 |     3 | low      |
| D53 | A registered drop zone inside a closed shadow root cannot receive drops                                         | packages/core/src/interactions/gestures/pointerDrag/dropZones.ts:34 (findZone)                       |    11 |     3 | medium   |
| D54 | Strict Mode drops starts made from a layout effect during effect replay                                         | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:184 (useDragGesture)              |    11 |     2 | low      |
| D55 | Changing a portal host during a drag makes the ghost jump                                                       | packages/core/src/interactions/gestures/pointerDrag/dragGhost.ts:70 (positionGhost)                  |    12 |     1 | low      |
| D56 | A ghost is clipped by the transformed scroll host it is supposed to leave                                       | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:48 (beginPointerDrag)             |    12 |     1 | medium   |
| D57 | Escape can cancel a drag belonging to a different document                                                      | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:204 (useDragHandle onCancel)      |    12 |     1 | low      |
| D58 | A throwing start callback leaves the gesture active without a pointer session                                   | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:129 (useDragGesture start)        |    12 |     1 | medium   |
| D59 | A drop-zone ref can lose the cleanup of a zone registered from its exit callback                                | packages/core/src/interactions/gestures/pointerDrag/pointerDrag.ts:225 (useDropZone ref callback)    |    12 |     1 | low      |
| D60 | A nested move can activate the same pending drag twice                                                          | packages/core/src/interactions/gestures/dragGesture/dragGesture.ts:139 (useDragGesture move)         |    13 |     1 | low      |
