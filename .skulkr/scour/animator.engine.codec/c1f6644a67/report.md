# animator.engine.codec: saturation

Repeated blind reviews of the area `animator.engine.codec` (6 files, 786 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.21. `skulkr scour report animator.engine.codec` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.70 |        – |     1.3 |
|   2 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.43 |    $1.14 |     1.4 |
|   3 | claude |        3 |   3 |        4 |   4 |   0 |        8.0 |    4.0 |    75.0% | $1.70 |    $0.71 |     5.0 |
|   4 | claude |        2 |   1 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $0.67 |    $0.70 |     1.7 |
|   5 | claude |        2 |   1 |        6 |   4 |   2 |        9.2 |    3.2 |    40.0% | $0.93 |    $0.74 |     2.3 |
|   6 | claude |        1 |   0 |        6 |   3 |   3 |        7.3 |    1.3 |    23.8% | $0.57 |    $0.83 |     1.5 |
|   7 | codex  |        0 |   0 |        6 |   3 |   3 |        7.3 |    1.3 |    25.0% | $0.21 |    $0.87 |     0.1 |
|   8 | codex  |        1 |   1 |        7 |   4 |   3 |        9.3 |    2.3 |    32.9% | $0.22 |    $0.78 |     0.1 |
|   9 | codex  |        1 |   1 |        8 |   5 |   3 |       11.7 |    3.7 |    39.5% | $0.22 |    $0.71 |     0.1 |
|  10 | codex  |        1 |   0 |        8 |   4 |   4 |        9.8 |    1.8 |    27.3% | $0.15 |    $0.72 |     0.1 |
|  11 | codex  |        1 |   1 |        9 |   5 |   4 |       11.8 |    2.8 |    33.2% | $0.19 |    $0.67 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |        6 |       18.5 |   12.5 |    92.6% |       – |
| claude         | Chao2     |        15 |        9 |       14.6 |    5.6 |    46.7% |       – |
| all sources    | Chao2     |        21 |       13 |       11.0 |    6.1 |    41.8% |       – |
| claude × codex | Chapman   |         – |        9 |       16.5 |    7.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                | where                                                                                                                     | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | axesOf rejects a plain object with an own numeric `__proto__` field, though every other path handles one                                                                                                              | packages/animator/src/engine/axes.ts:97 (axesOf)                                                                          |     2 |      2 |     0 | low      |
| D2  | isActive answers true for an animation that has already finished when called from inside its own onDone                                                                                                               | packages/animator/src/engine/animatorApi.ts:151 (createAnimatorApi, isActive)                                             |     3 |      2 |     0 | medium   |
| D3  | A tween stopped before its first frame stays in the codec's queue until a frame runs                                                                                                                                  | packages/animator/src/engine/codec.ts:105 (createCodec, stop)                                                             |     3 |      1 |     0 | low      |
| D4  | axesOf accepts an empty array but refuses an empty object                                                                                                                                                             | packages/animator/src/engine/axes.ts:69 (axesOf)                                                                          |     3 |      2 |     0 | low      |
| D5  | A path voice's velocity ignores its playback rate: when paused, sped up or played backward it still reports the forward 1× slope                                                                                      | packages/animator/src/engine/codecVoice.ts:42 (pathVelocity)                                                              |     4 |      1 |     0 | low      |
| D6  | axesOf accepts a sparse array, and its hole reads as NaN on every axis                                                                                                                                                | packages/animator/src/engine/axes.ts:69 (axesOf)                                                                          |     5 |      1 |     1 | low      |
| D7  | Inferred array axis functions read the original array's live length, so resizing it later makes a live target emit wrong-length values or write past its axis span                                                    | packages/animator/src/engine/axes.ts:66 (axesOf)                                                                          |     8 |      0 |     1 | low      |
| D8  | A loop's completion watcher matches a child handle by numeric ID alone, so an external animator's handle reads as finished at once (and gets canceled early) or binds to an unrelated local animation on ID collision | packages/animator/src/engine/animatorApi.ts:176 (createAnimatorApi), packages/animator/src/loop.ts:69                     |     9 |      0 |     1 | –        |
| D9  | A frame that crosses a rewound spring's cue time publishes the held first position, because waiting springs are checked before the clock advances                                                                     | packages/animator/src/engine/codec.ts:199                                                                                 |    11 |      0 |     1 | –        |
| D10 | Passing a foreign animator's handle to cancel cancels an unrelated animation with the same numeric ID in this animator's table                                                                                        | packages/animator/src/engine/animatorApi.ts:142 (cancel)                                                                  |     – |      0 |     0 | medium   |
| D11 | A throwing onCancel callback during cancelAll propagates before the host's cancelFrame is called, leaving a requested frame outstanding                                                                               | packages/animator/src/engine/animatorApi.ts:144 (cancelAll)                                                               |     – |      0 |     0 | low      |
| D12 | cancelAll cancels the host frame after the onCancel reports run, so a frame requested by an animation one of those reports starts is canceled and that animation stalls                                               | packages/animator/src/engine/animatorApi.ts:150 (createAnimatorApi, cancelAll)                                            |     – |      0 |     0 | medium   |
| D13 | A timeline track's hold is not released when the target is stopped with target.stop() or when its table row is removed, so the hold keeps moving the target                                                           | packages/animator/src/engine/animatorApi.ts:84 (startTimeline hold), packages/animator/src/engine/holds.ts:150 (openHold) |     – |      0 |     0 | medium   |
