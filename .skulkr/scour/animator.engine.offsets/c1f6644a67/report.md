# animator.engine.offsets: saturation

Repeated blind reviews of the area `animator.engine.offsets` (5 files, 911 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report animator.engine.offsets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.84 |    $0.28 |     2.3 |
|   2 | claude |        2 |   0 |        3 |   1 |   2 |        3.1 |    0.1 |     4.0% | $0.69 |    $0.51 |     2.3 |
|   3 | claude |        3 |   1 |        4 |   2 |   0 |        4.7 |    0.7 |    12.5% | $0.97 |    $0.63 |     3.1 |
|   4 | claude |        4 |   1 |        5 |   2 |   1 |        5.4 |    0.4 |    12.5% | $0.99 |    $0.70 |     3.2 |
|   5 | claude |        2 |   1 |        6 |   3 |   1 |        7.2 |    1.2 |    17.1% | $1.06 |    $0.76 |     3.9 |
|   6 | codex  |        0 |   0 |        6 |   3 |   1 |        7.3 |    1.3 |    17.6% | $0.21 |    $0.79 |     0.1 |
|   7 | codex  |        1 |   1 |        7 |   4 |   1 |        9.6 |    2.6 |    23.1% | $0.24 |    $0.71 |     0.1 |
|   8 | codex  |        1 |   1 |        8 |   5 |   1 |       12.4 |    4.4 |    27.8% | $0.22 |    $0.65 |     0.1 |
|   9 | codex  |       17 |  13 |       21 |  15 |   4 |       46.0 |   25.0 |    42.6% | $0.28 |    $0.26 |     2.5 |
|  10 | codex  |       13 |   3 |       24 |  10 |  10 |       28.5 |    4.5 |    17.8% | $0.29 |    $0.24 |     2.4 |
|  11 | codex  |       12 |   2 |       26 |   9 |   8 |       30.6 |    4.6 |    13.4% | $0.30 |    $0.23 |     2.9 |
|  12 | codex  |       13 |   0 |       26 |   6 |   6 |       28.8 |    2.8 |     7.2% | $0.28 |    $0.24 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         7 |       22 |       23.8 |    1.8 |     6.4% |       – |
| all sources    | Chao2     |        22 |       26 |       12.0 |   26.7 |    50.6% |       – |
| claude × codex | Chapman   |         – |       26 |       52.7 |   26.7 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                                               | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A spring or coast on a target accepts non-finite stiffness, damping or mass, which the plain spring refuses                                                | packages/animator/src/engine/offsetPhysics.ts:11 (constantsFor)                                     |     1 |      5 |     0 | medium   |
| D2  | A plain spring given `to` and stiffness 0 never ends: it ticks every frame forever and never calls onDone                                                  | packages/animator/src/engine/physicsAnimation.ts:40 (startPhysics), :63 (landed)                    |     1 |      5 |     0 | medium   |
| D3  | An unknown spring `preset` is silently ignored, and the preset name is looked up through the prototype chain                                               | packages/animator/src/engine/physicsAnimation.ts:7 (resolveSpringConstants)                         |     1 |      2 |     0 | low      |
| D4  | A target's getter or axes' add that throws during show escapes the frame, though shown exists to keep a throwing target from stopping the frame loop       | packages/animator/src/engine/offsets.ts:258 (createTargetBook → show), also :259 and :266 (showNow) |     3 |      1 |     4 | medium   |
| D5  | A plain spring or coast accepts NaN or infinite from/to/velocity, which the target path refuses                                                            | packages/animator/src/engine/physicsAnimation.ts:43 (startPhysics, checkShape)                      |     4 |      1 |     2 | medium   |
| D6  | A plain spring given `to` and damping 0 oscillates forever and never lands or calls onDone, though the target path refuses it                              | packages/animator/src/engine/physicsAnimation.ts:66 (startPhysics, landed)                          |     5 |      1 |     0 | low      |
| D7  | Retargeting from onTick on the final physics tick is lost: the voice ends anyway and completion fires for the old landing                                  | packages/animator/src/engine/physicsAnimation.ts:104 (startPhysics tick)                            |     7 |      0 |     4 | medium   |
| D8  | An infinite-duration target tween without a tick callback never completes when played backward; its Infinity-due tick is never moved into the rewind queue | packages/animator/src/engine/offsetTween.ts:84                                                      |     8 |      0 |     1 | –        |
| D9  | Retargeting from the final tick of a target spring drops the new destination.                                                                              | packages/animator/src/engine/offsetPhysics.ts:157 (startOffsetPhysics)                              |     9 |      0 |     3 | medium   |
| D10 | Target springs can settle outside their configured threshold.                                                                                              | packages/animator/src/engine/offsetPhysics.ts:62 (startVoices)                                      |     9 |      0 |     2 | medium   |
| D11 | The standalone spring ignores the public interpolate option.                                                                                               | packages/animator/src/engine/physicsAnimation.ts:96 (startPhysics)                                  |     9 |      0 |     4 | medium   |
| D12 | A custom target tween can strand ownership when its initial sample throws on the second read.                                                              | packages/animator/src/engine/offsetTween.ts:51 (startOffsetTween)                                   |     9 |      0 |     4 | medium   |
| D13 | An invalid target tween path cancels the animation the tween was supposed to replace.                                                                      | packages/animator/src/engine/offsetTween.ts:24 (startOffsetTween)                                   |     9 |      0 |     1 | medium   |
| D14 | A short sample from a custom tween path produces NaN target axes.                                                                                          | packages/animator/src/engine/offsetTween.ts:37 (startOffsetTween)                                   |     9 |      0 |     3 | medium   |
| D15 | Canceled lane slots accumulate when cancelAll prevents the next frame.                                                                                     | packages/animator/src/engine/lanes.ts:177 (createLanes.leave)                                       |     9 |      0 |     4 | medium   |
| D16 | Detached target states accumulate in the adjustment queue across cancelAll calls.                                                                          | packages/animator/src/engine/offsets.ts:194 (createTargetBook)                                      |     9 |      0 |     2 | medium   |
| D17 | A quiet indefinite target spring never completes when rewound.                                                                                             | packages/animator/src/engine/offsetPhysics.ts:34 (restWaits.again)                                  |     9 |      0 |     2 | medium   |
| D18 | A quiet target spring can call onDone twice if the first call throws.                                                                                      | packages/animator/src/engine/offsetPhysics.ts:93 (startOffsetPhysics)                               |     9 |      0 |     4 | medium   |
| D19 | Sparse target inputs bypass finite-axis validation.                                                                                                        | packages/animator/src/engine/offsets.ts:10 (axesFor)                                                |     9 |      0 |     3 | low      |
| D20 | A target tween loses its explicit from offset on held axes when from equals to.                                                                            | packages/animator/src/engine/offsets.ts:83 (shareBehind)                                            |     9 |      0 |     3 | medium   |
| D21 | Retargeting can create an unowned spring voice when the setter cancels the handle.                                                                         | packages/animator/src/engine/offsetPhysics.ts:182 (startOffsetPhysics.setTarget)                    |     9 |      0 |     2 | medium   |
| D22 | Retargeting a spring can hide an offset that was visible above a hold.                                                                                     | packages/animator/src/engine/offsetPhysics.ts:181 (startOffsetPhysics)                              |    10 |      0 |     2 | medium   |
| D23 | A released hold still suppresses a spring's later destinations.                                                                                            | packages/animator/src/engine/offsetPhysics.ts:185 (startOffsetPhysics)                              |    10 |      0 |     3 | medium   |
| D24 | Wrapping the spring's start and committed move separately can produce a near-full-turn offset above a hold.                                                | packages/animator/src/engine/offsetPhysics.ts:61 (startVoices)                                      |    10 |      0 |     1 | medium   |
| D25 | A landing spring calls onTick twice in one frame.                                                                                                          | packages/animator/src/engine/physicsAnimation.ts:103 (startPhysics / tick)                          |    11 |      0 |     1 | low      |
| D26 | A target coast that settles by its first sampled frame skips onTick.                                                                                       | packages/animator/src/engine/offsetPhysics.ts:151 (startOffsetPhysics / tick)                       |    11 |      0 |     1 | medium   |
