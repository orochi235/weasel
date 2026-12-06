# animator_2: saturation

Repeated blind reviews of the area `animator_2` (11 files, 1305 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.21, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. `skulkr scour report animator_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   5 |        5 |   5 |   0 |          – |      – |        – | $1.58 |    $0.32 |     3.7 |
|   2 | claude |        2 |   0 |        5 |   2 |   3 |        5.3 |    0.3 |     6.3% | $1.09 |    $0.53 |     2.1 |
|   3 | claude |        2 |   0 |        5 |   1 |   3 |        5.1 |    0.1 |     2.5% | $0.71 |    $0.68 |     2.3 |
|   4 | claude |        3 |   1 |        6 |   1 |   4 |        6.1 |    0.1 |     2.1% | $1.48 |    $0.81 |     4.7 |
|   5 | claude |        8 |   5 |       11 |   6 |   1 |       17.0 |    6.0 |    25.2% | $0.91 |    $0.53 |     3.0 |
|   6 | claude |        7 |   2 |       13 |   5 |   4 |       15.6 |    2.6 |    13.1% | $1.01 |    $0.52 |     2.8 |
|   7 | claude |        4 |   0 |       13 |   5 |   3 |       16.6 |    3.6 |    12.6% | $1.27 |    $0.62 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         1 |        4 |          – |      – |        – |       – |
| all sources | Chao2     |         1 |        4 |        7.0 |      – |        – |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                                  | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A NaN joint-weight edit propagates through clamping and normalization and drops all influence on the point, leaving an empty skin                              | packages/animator/src/rig/weightEdits.ts:21 (setJointWeights)                          |     1 |      5 | medium   |
| D2  | toSkinPolygon stores a rect's corners as absolute Float32 coordinates with no origin, so precision is lost far from the origin                                 | packages/animator/src/rig/skin.ts:40 (toSkinPolygon)                                   |     1 |      6 | medium   |
| D3  | A stagger child that has already finished is counted done before it is added, and is still kept as a live child                                                | packages/animator/src/stagger.ts:262 (runStagger fire)                                 |     5 |      3 | low      |
| D4  | skinPath writes its output relative to the rest path's origin, so a rect or a polygon with no origin far from the origin loses precision in the skinned result | packages/animator/src/rig/skin.ts:80 (skinPath)                                        |     1 |      4 | medium   |
| D5  | solveIk's two-joint solve flips the input pose's bend side when the target lies off to the side of the current tip                                             | packages/animator/src/rig/solveIk.ts:170 (solveIk, `bendSide`)                         |     1 |      4 | medium   |
| D6  | solveIk cannot reach its default tolerance far from the origin because every matrix it composes is float32                                                     | packages/animator/src/rig/solveIk.ts:110 (solveIk, `resolve` / `tipWorld`)             |     1 |      2 | medium   |
| D7  | A stagger canceled while its items are starting still calls the factory for each remaining item that starts at once                                            | packages/animator/src/stagger.ts:232 (runStagger, `fire`)                              |     4 |      1 | low      |
| D8  | A stagger's due items all start at the frame they're noticed, losing their offsets within a frame                                                              | packages/animator/src/stagger.ts:117 (CompositeHandle.fireDue)                         |     5 |      1 | medium   |
| D9  | A stagger's time scale overwrites the time scale each item's own handle was given                                                                              | packages/animator/src/stagger.ts:107 (CompositeHandle.addChild), :156 (applyTimeScale) |     5 |      2 | low      |
| D10 | motionsFromRest builds each motion from Float32 matrices, so a skeleton far from the origin jitters even at rest                                               | packages/animator/src/rig/skin.ts:26 (motionsFromRest)                                 |     5 |      2 | low      |
| D11 | The 'remove' brush does nothing to a point weighted only by the brushed joint, then drops it to unweighted at d = 0                                            | packages/animator/src/rig/weightEdits.ts:73 (brushWeights) with :37 (setJointWeights)  |     5 |      1 | low      |
| D12 | A stagger started at its end (in a loop or a timeline run backward) ignores supervisor.atEnd and ends at once having shown nothing                             | packages/animator/src/stagger.ts:230 (runStagger)                                      |     6 |      1 | medium   |
| D13 | solveIk silently accepts a NaN tolerance or iterations and never iterates                                                                                      | packages/animator/src/rig/solveIk.ts:93 (solveIk)                                      |     6 |      1 | low      |
