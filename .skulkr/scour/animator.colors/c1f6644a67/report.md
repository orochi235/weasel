# animator.colors: saturation

Repeated blind reviews of the area `animator.colors` (14 files, 1384 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D13 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report animator.colors` rewrites this file from the ledger.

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
|   9 | codex  |        5 |   5 |       14 |  10 |   2 |       36.2 |   22.2 |    45.4% | $0.28 |    $0.37 |     1.0 |
|  10 | codex  |        6 |   3 |       17 |  10 |   5 |       26.0 |    9.0 |    33.3% | $0.32 |    $0.33 |     1.1 |
|  11 | codex  |        6 |   3 |       20 |  13 |   2 |       58.4 |   38.4 |    38.2% | $0.29 |    $0.29 |     1.1 |
|  12 | codex  |        7 |   2 |       22 |  12 |   5 |       35.2 |   13.2 |    27.9% | $0.27 |    $0.28 |     0.9 |
|  13 | codex  |       10 |   2 |       24 |  10 |   8 |       29.8 |    5.8 |    17.6% | $0.33 |    $0.27 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       15 |       16.7 |    1.7 |     9.2% |       – |
| all sources    | Chao2     |        18 |       27 |       13.0 |  105.0 |    79.5% |       – |
| claude × codex | Chapman   |         – |       24 |      132.0 |  108.0 |        – |       0 |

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
| D13 | A subscriber can remove a newly installed cycle's override before the cycle starts watching it, so the cycle misses the removal                                                                   | packages/animator/src/colorCycle.ts:81 (cycleVertexColors)                                                                             |     9 |      0 |     5 | medium   |
| D14 | The cycle reads period from the caller's live options object, so changing a reused options object changes an already installed cycle                                                              | packages/animator/src/colorCycle.ts:58 (cycleVertexColors)                                                                             |     9 |      0 |     2 | low      |
| D15 | A resize notification fired while resolving a target can invalidate that target before it is returned                                                                                             | packages/animator/src/colorRegistry.ts:138 (ColorOverrideRegistry.target)                                                              |     9 |      0 |     2 | medium   |
| D16 | ElementTargetOptions accepts incomplete and conflicting storage modes                                                                                                                             | packages/animator/src/elementTarget.ts:31 (ElementTargetOptions)                                                                       |     9 |      0 |     4 | low      |
| D17 | A loop canceled during its child's start leaves that child running                                                                                                                                | packages/animator/src/loop.ts:110 (createLoop)                                                                                         |     9 |      0 |     5 | medium   |
| D18 | staggerVertexColors passes interpolators individual colors instead of complete color arrays                                                                                                       | packages/animator/src/colorHelpers.ts:205 (staggerVertexColors)                                                                        |    10 |      0 |     2 | medium   |
| D19 | Deferred disposal cancellation in a hosted animator leaves a color override painted                                                                                                               | packages/animator/src/createHostedAnimator.ts:49 (createHostedAnimator)                                                                |    10 |      0 |     2 | medium   |
| D20 | Clearing a channel can delete a replacement override that a subscriber installed during the clear                                                                                                 | packages/animator/src/colorRegistry.ts:70 (ColorOverrideRegistry.clear)                                                                |    10 |      0 |     2 | medium   |
| D21 | Clearing a color target inside a function override can throw during paint                                                                                                                         | packages/animator/src/colorRegistry.ts:200 (ColorOverrideRegistry.resolve)                                                             |    11 |      0 |     1 | low      |
| D22 | Staggered colors pass overshooting progress to interpolators that accept only normalized progress                                                                                                 | packages/animator/src/colorHelpers.ts:204 (staggerVertexColors)                                                                        |    11 |      0 |     1 | medium   |
| D23 | Element targets leave old inline properties behind when the style mapping changes keys                                                                                                            | packages/animator/src/elementTarget.ts:67 (writeStyle)                                                                                 |    11 |      0 |     3 | medium   |
| D24 | Calling next again from an old loop pass starts overlapping children                                                                                                                              | packages/animator/src/loop.ts:79 (createLoop)                                                                                          |    12 |      0 |     2 | medium   |
| D25 | Loop ownership check can accept another animator's handle that has a matching id                                                                                                                  | packages/animator/src/loop.ts:105 (createLoop)                                                                                         |    12 |      0 |     1 | low      |
| D26 | A loop can wait forever on its own handle or on another loop in a cycle                                                                                                                           | packages/animator/src/loop.ts:105 (createLoop)                                                                                         |    13 |      0 |     1 | medium   |
| D27 | A stagger with step-start easing changes anchors before their delay expires                                                                                                                       | packages/animator/src/colorHelpers.ts:204 (staggerVertexColors)                                                                        |    13 |      0 |     1 | medium   |
