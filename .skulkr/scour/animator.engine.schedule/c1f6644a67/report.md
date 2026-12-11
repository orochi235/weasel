# animator.engine.schedule: saturation

Repeated blind reviews of the area `animator.engine.schedule` (7 files, 865 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.64. `skulkr scour report animator.engine.schedule` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.07 |    $0.53 |     3.5 |
|   2 | claude |        2 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.71 |    $0.89 |     2.4 |
|   3 | claude |        2 |   1 |        3 |   2 |   0 |        3.7 |    0.7 |    20.0% | $1.44 |    $1.07 |     5.0 |
|   4 | claude |        2 |   2 |        5 |   4 |   0 |        9.5 |    4.5 |    46.8% | $1.10 |    $0.86 |     3.4 |
|   5 | claude |        1 |   1 |        6 |   5 |   0 |       14.0 |    8.0 |    55.6% | $0.69 |    $0.83 |     2.2 |
|   6 | claude |        2 |   0 |        6 |   4 |   1 |        8.5 |    2.5 |    36.4% | $0.62 |    $0.94 |     1.8 |
|   7 | claude |        2 |   1 |        7 |   5 |   0 |       15.6 |    8.6 |    38.5% | $0.74 |    $0.91 |     2.4 |
|   8 | claude |        1 |   0 |        7 |   5 |   0 |       15.8 |    8.8 |    35.9% | $0.68 |    $1.01 |     2.1 |
|   9 | claude |        1 |   0 |        7 |   5 |   0 |       15.9 |    8.9 |    33.6% | $0.80 |    $1.12 |     2.4 |
|  10 | claude |        1 |   0 |        7 |   5 |   0 |       16.0 |    9.0 |    31.6% | $0.63 |    $1.21 |     1.8 |
|  11 | claude |        3 |   1 |        8 |   5 |   1 |       12.5 |    4.5 |    26.7% | $1.26 |    $1.22 |     4.2 |
|  12 | claude |        2 |   1 |        9 |   5 |   2 |       14.7 |    5.7 |    23.3% | $1.30 |    $1.23 |     2.7 |
|  13 | codex  |        0 |   0 |        9 |   5 |   2 |       14.8 |    5.8 |    23.4% | $0.22 |    $1.25 |     0.1 |
|  14 | codex  |        1 |   1 |       10 |   6 |   2 |       18.4 |    8.4 |    27.2% | $0.22 |    $1.15 |     0.1 |
|  15 | codex  |        1 |   1 |       11 |   7 |   2 |       22.4 |   11.4 |    30.6% | $0.23 |    $1.07 |     0.1 |
|  16 | codex  |        1 |   1 |       12 |   8 |   2 |       27.0 |   15.0 |    33.7% | $0.14 |    $0.99 |     0.1 |
|  17 | codex  |        1 |   1 |       13 |   9 |   2 |       32.1 |   19.1 |    36.5% | $0.14 |    $0.92 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         1 |        2 |          – |      – |        – |       – |
| codex          | Chao2     |         5 |        4 |        8.8 |    4.8 |    85.7% |       – |
| all sources    | Chao2     |        27 |       14 |       17.0 |   35.0 |    71.4% |       – |
| claude × codex | Chapman   |         – |       13 |       49.0 |   36.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                    | where                                                                                                                   | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A tween's `onCancel` runs after its `onDone` when `onDone` starts the next tween under the same cancelKey (or cancels it)                                                                                 | packages/animator/src/engine/table.ts:161 (retire), packages/animator/src/engine/table.ts:251 (cancelAll)               |     1 |      1 |     0 | medium   |
| D2  | `retire` recurses without end when an animation's `onCancel` starts an animation under its own cancelKey or cancels itself                                                                                | packages/animator/src/engine/table.ts:157-176 (retire), packages/animator/src/engine/table.ts:178-181 (cancelByKey)     |     1 |      8 |     0 | high     |
| D3  | Canceling an animation from an `end` listener while `finish` runs removes it from the schedule twice and corrupts the schedule's counters                                                                 | packages/animator/src/engine/table.ts:234 (createTable / finish); packages/animator/src/engine/schedule.ts:122 (remove) |     3 |      1 |     0 | low      |
| D4  | `finish` never requests the frame owed to a target that came to rest, though `retire` does                                                                                                                | packages/animator/src/engine/table.ts:231 (createTable → finish)                                                        |     4 |      1 |     0 | medium   |
| D5  | A spring voice that has rewound stays frozen at its first frame once the animation plays forward again                                                                                                    | packages/animator/src/engine/rewinds.ts:41 (createRewinds → rate / frame)                                               |     4 |      2 |     0 | medium   |
| D6  | cancelAll retires an animation that an earlier onCancel in the same pass already canceled, so its onCancel runs twice and a second `cancel` is reported                                                   | packages/animator/src/engine/table.ts:248 (createTable → cancelAll)                                                     |     5 |      3 |     0 | medium   |
| D7  | A tween with ms Infinity started while the animator plays backward starts its clock at Infinity and never moves                                                                                           | packages/animator/src/engine/tweenAnimation.ts:50 (startTween, `startAt`)                                               |     7 |      2 |     0 | low      |
| D8  | A spring or coast with no `onTick`, deferred to Infinity, is never ticked while the animator plays backward                                                                                               | packages/animator/src/engine/schedule.ts:83 (wait)                                                                      |    11 |      1 |     0 | low      |
| D9  | Calling `cancelAll` from inside an `onCancel` during `retire` removes the animation from the schedule again and drives the `awake`/`waiting` counters negative, so later animations stall after one frame | packages/animator/src/engine/table.ts:165 (retire), packages/animator/src/engine/table.ts:259 (cancelEvery)             |    12 |      1 |     0 | medium   |
| D10 | A rewind restores rotation offsets by component-wise addition instead of quaternion multiplication, which can show a non-unit quaternion to a frame callback                                              | packages/animator/src/engine/rewinds.ts:50                                                                              |    14 |      0 |     1 | low      |
| D11 | A rewind restores a voice's rotation after rotations it originally preceded, so composition order changes and the orientation jumps at the rewind boundary                                                | packages/animator/src/engine/rewinds.ts:46                                                                              |    15 |      0 |     1 | –        |
| D12 | A throw from the initial target read during registration leaves the animation registered with no handle returned and no frame requested                                                                   | packages/animator/src/engine/table.ts:237 (registration → showNow/readTarget)                                           |    16 |      0 |     1 | low      |
| D13 | A registration that fails while interrupting the prior animation stops the new voice but never releases its clock, leaking one clock per failure                                                          | packages/animator/src/engine/table.ts:105 (registration)                                                                |    17 |      0 |     1 | –        |
| D14 | An animation paused at its end while playing backward is treated as playing forward and finishes at `to`                                                                                                  | packages/animator/src/engine/tweenAnimation.ts:69 (startTween tick); also offsetTween.ts:106, handoff/run.ts:139        |     – |      0 |     0 | medium   |
