# animator.colors: saturation

Repeated blind reviews of the area `animator.colors` (17 files, 1384 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.53. `skulkr scour report animator.colors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   2 |        3 |   3 |   0 |          – |      – |        – | $1.34 |    $0.45 |     2.9 |
|   2 | claude |        4 |   1 |        5 |   3 |   2 |        6.1 |    1.1 |    18.4% | $0.64 |    $0.40 |     1.9 |
|   3 | claude |        2 |   1 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.63 |    $0.44 |     2.1 |
|   4 | claude |        2 |   0 |        6 |   2 |   3 |        6.5 |    0.5 |     9.1% | $0.81 |    $0.57 |     2.6 |
|   5 | claude |        2 |   0 |        6 |   2 |   2 |        6.8 |    0.8 |    10.3% | $0.82 |    $0.71 |     2.6 |
|   6 | codex  |        1 |   0 |        7 |   3 |   2 |        8.9 |    1.9 |    16.9% | $0.24 |    $0.64 |     0.1 |
|   7 | codex  |        1 |   1 |        8 |   4 |   2 |       11.4 |    3.4 |    22.9% | $0.23 |    $0.59 |     0.2 |
|   8 | codex  |        1 |   1 |        9 |   5 |   2 |       14.5 |    5.5 |    28.0% | $0.24 |    $0.55 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        4 |        8.5 |    4.5 |    81.8% |       – |
| claude         | Chao2     |         9 |       10 |       15.6 |    5.6 |    18.9% |       – |
| all sources    | Chao2     |        13 |       12 |        8.0 |   15.0 |    55.6% |       – |
| claude × codex | Chapman   |         – |        9 |       27.0 |   18.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                            | where                                                                                                                                  | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A disposed hosted animator still accepts new tweens that report active but never advance, and repeated dispose() leaves them active                                                               | packages/animator/src/createHostedAnimator.ts:51                                                                                       |     – |      0 |     0 | medium   |
| D2  | tweenVertexColors and staggerVertexColors read the caller's live from/to arrays every frame but commit a copy taken at start, so mid-tween mutations show during the tween and are lost at commit | packages/animator/src/colorHelpers.ts:93 (tweenVertexColors), packages/animator/src/colorHelpers.ts:181 (staggerVertexColors colorsAt) |     2 |      3 |     0 | medium   |
| D3  | A loop pass whose child finishes synchronously leaves `current` pointing at the stale child                                                                                                       | packages/animator/src/loop.ts:83 (createLoop / next)                                                                                   |     6 |      0 |     1 | low      |
| D4  | Skeleton transforms are resolved in Float32, so a rig far from the origin loses precision                                                                                                         | packages/animator/src/rig/resolveSkeleton.ts:20 (toMat3)                                                                               |     1 |      4 |     0 | medium   |
| D5  | A loop whose pass ends without calling onDone stays registered forever, keeping isActive true and the frame loop running                                                                          | packages/animator/src/loop.ts:73 (createLoop next), packages/animator/src/loop.ts:124 (createTweenLoop factory)                        |     – |      0 |     0 | medium   |
| D6  | axisIndexes returns an axis twice when both a name and its path prefix are listed, so a hold counts that axis twice                                                                               | packages/animator/src/axisNames.ts:44 (axisIndexes)                                                                                    |     – |      0 |     0 | low      |
| D7  | createHostedAnimator passes host.now unbound, so a host whose now() reads this throws                                                                                                             | packages/animator/src/createHostedAnimator.ts:43 (createHostedAnimator)                                                                |     1 |      2 |     0 | medium   |
| D8  | createElementTarget accepts a NaN sampleRate, so a compositor handoff samples no keyframes                                                                                                        | packages/animator/src/elementTarget.ts:97 (createElementTarget)                                                                        |     1 |      2 |     0 | low      |
| D9  | cycleVertexColors' doc says the override reads performance.now(), but it reads the animator's clock                                                                                               | packages/animator/src/colorCycle.ts:35 (cycleVertexColors doc)                                                                         |     2 |      1 |     0 | low      |
| D10 | cycleVertexColors produces NaN colors when the base array's length is not a multiple of 4                                                                                                         | packages/animator/src/colorCycle.ts:56 (override)                                                                                      |     3 |      1 |     0 | low      |
| D11 | An animation started by a cancellation observer during dispose()'s cancelAll is registered after the clear and stays active forever, because the host is marked disposed only afterward           | packages/animator/src/createHostedAnimator.ts:56 (dispose)                                                                             |     7 |      0 |     1 | medium   |
| D12 | cycleVertexColors canceled by a start observer during its own registration calls an uninitialized unsubscribe, aborting cleanup and leaving the color override installed                          | packages/animator/src/colorCycle.ts:80 (cycleVertexColors), colorCycle.ts:86 (end)                                                     |     8 |      0 |     1 | –        |
