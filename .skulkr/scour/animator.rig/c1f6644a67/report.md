# animator.rig: saturation

Repeated blind reviews of the area `animator.rig` (11 files, 1305 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D14 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report animator.rig` rewrites this file from the ledger.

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
|   8 | codex  |        0 |   0 |       13 |   5 |   3 |       16.6 |    3.6 |    12.9% | $0.22 |    $0.64 |     0.1 |
|   9 | codex  |        1 |   1 |       14 |   6 |   3 |       19.3 |    5.3 |    15.7% | $0.22 |    $0.61 |     0.1 |
|  10 | codex  |        1 |   1 |       15 |   7 |   3 |       22.4 |    7.4 |    18.3% | $0.14 |    $0.58 |     0.2 |
|  11 | codex  |        1 |   0 |       15 |   7 |   3 |       22.4 |    7.4 |    17.9% | $0.15 |    $0.59 |     0.2 |
|  12 | codex  |       14 |  11 |       26 |  16 |   5 |       49.5 |   23.5 |    30.3% | $0.36 |    $0.35 |     2.9 |
|  13 | codex  |       17 |   5 |       31 |  12 |  12 |       36.5 |    5.5 |    15.4% | $0.37 |    $0.31 |     2.8 |
|  14 | codex  |       15 |   4 |       35 |  13 |  10 |       42.8 |    7.8 |    14.2% | $0.34 |    $0.28 |     2.5 |
|  15 | codex  |       16 |   2 |       37 |  10 |  12 |       40.9 |    3.9 |     8.7% | $0.29 |    $0.27 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       25 |       26.0 |    1.0 |     3.7% |       – |
| all sources    | Chao2     |        20 |       37 |       15.0 |  144.0 |    79.6% |       – |
| claude × codex | Chapman   |         – |       37 |      181.0 |  144.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                                  | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A NaN joint-weight edit propagates through clamping and normalization and drops all influence on the point, leaving an empty skin                                        | packages/animator/src/rig/weightEdits.ts:21 (setJointWeights)                          |     1 |      5 |     0 | medium   |
| D2  | toSkinPolygon stores a rect's corners as absolute Float32 coordinates with no origin, so precision is lost far from the origin                                           | packages/animator/src/rig/skin.ts:40 (toSkinPolygon)                                   |     1 |      6 |     0 | medium   |
| D3  | A stagger child that has already finished is counted done before it is added, and is still kept as a live child                                                          | packages/animator/src/stagger.ts:262 (runStagger fire)                                 |     5 |      3 |     0 | low      |
| D4  | skinPath writes its output relative to the rest path's origin, so a rect or a polygon with no origin far from the origin loses precision in the skinned result           | packages/animator/src/rig/skin.ts:80 (skinPath)                                        |     1 |      4 |     4 | medium   |
| D5  | solveIk's two-joint solve flips the input pose's bend side when the target lies off to the side of the current tip                                                       | packages/animator/src/rig/solveIk.ts:170 (solveIk, `bendSide`)                         |     1 |      4 |     0 | medium   |
| D6  | solveIk cannot reach its default tolerance far from the origin because every matrix it composes is float32                                                               | packages/animator/src/rig/solveIk.ts:110 (solveIk, `resolve` / `tipWorld`)             |     1 |      2 |     0 | medium   |
| D7  | A stagger canceled while its items are starting still calls the factory for each remaining item that starts at once                                                      | packages/animator/src/stagger.ts:232 (runStagger, `fire`)                              |     4 |      1 |     0 | low      |
| D8  | A stagger's due items all start at the frame they're noticed, losing their offsets within a frame                                                                        | packages/animator/src/stagger.ts:117 (CompositeHandle.fireDue)                         |     5 |      1 |     0 | medium   |
| D9  | A stagger's time scale overwrites the time scale each item's own handle was given                                                                                        | packages/animator/src/stagger.ts:107 (CompositeHandle.addChild), :156 (applyTimeScale) |     5 |      2 |     0 | low      |
| D10 | motionsFromRest builds each motion from Float32 matrices, so a skeleton far from the origin jitters even at rest                                                         | packages/animator/src/rig/skin.ts:26 (motionsFromRest)                                 |     5 |      2 |     0 | low      |
| D11 | The 'remove' brush does nothing to a point weighted only by the brushed joint, then drops it to unweighted at d = 0                                                      | packages/animator/src/rig/weightEdits.ts:73 (brushWeights) with :37 (setJointWeights)  |     5 |      1 |     0 | low      |
| D12 | A stagger started at its end (in a loop or a timeline run backward) ignores supervisor.atEnd and ends at once having shown nothing                                       | packages/animator/src/stagger.ts:230 (runStagger)                                      |     6 |      1 |     0 | medium   |
| D13 | solveIk silently accepts a NaN tolerance or iterations and never iterates                                                                                                | packages/animator/src/rig/solveIk.ts:93 (solveIk)                                      |     6 |      1 |     0 | low      |
| D14 | A throwing child cancel() skips the remaining children, which keep updating targets after the stagger is canceled                                                        | packages/animator/src/stagger.ts (CompositeHandle cancel)                              |     9 |      0 |     5 | medium   |
| D15 | solveIk's reach bound uses current skeleton-space link lengths, so under a nonuniformly scaled parent a reachable target is treated as unreachable and never bent toward | packages/animator/src/rig/solveIk.ts:184 (solveIk)                                     |    10 |      0 |     5 | medium   |
| D16 | Joint selection throws when a joint name matches another joint's axis.                                                                                                   | packages/animator/src/rig/skeletonAxes.ts:24 (jointAxes)                               |    12 |      0 |     2 | medium   |
| D17 | CCD leaves a straight three-joint chain stuck on a reachable collinear target.                                                                                           | packages/animator/src/rig/solveIk.ts:216 (solveIk)                                     |    12 |      0 |     4 | medium   |
| D18 | The IK blend example passes the solve result wrapper to the hold instead of the pose.                                                                                    | packages/animator/src/rig/solveIk.ts:96 (solveIk)                                      |    12 |      0 |     1 | low      |
| D19 | Skinning treats inherited keys as joint weights.                                                                                                                         | packages/animator/src/rig/skin.ts:64 (skinPath)                                        |    12 |      0 |     2 | low      |
| D20 | Large finite skin weights overflow before normalization.                                                                                                                 | packages/animator/src/rig/skin.ts:74 (skinPath)                                        |    12 |      0 |     3 | low      |
| D21 | A nested stagger discards elapsed time when its outer stagger starts it late.                                                                                            | packages/animator/src/stagger.ts:258 (runStagger)                                      |    12 |      0 |     4 | medium   |
| D22 | Removing future items during stagger startup leaves the stagger registered indefinitely.                                                                                 | packages/animator/src/stagger.ts:258 (runStagger)                                      |    12 |      0 |     2 | low      |
| D23 | A composite can still start children after being canceled from its start event.                                                                                          | packages/animator/src/supervisor.ts:81 (supervisors)                                   |    12 |      0 |     4 | medium   |
| D24 | Float32 table rows lose the cumulative effect of individually small moves.                                                                                               | packages/animator/src/tableMoves.ts:94 (add)                                           |    12 |      0 |     4 | medium   |
| D25 | IK's out-of-reach shortcut skips the correction needed after joint limits truncate a turn.                                                                               | packages/animator/src/rig/solveIk.ts:184 (solveIk)                                     |    12 |      0 |     3 | medium   |
| D26 | A fractional IK iteration cap allows more sweeps than requested.                                                                                                         | packages/animator/src/rig/solveIk.ts:216 (solveIk)                                     |    12 |      0 |     2 | low      |
| D27 | A stagger counts sparse-array holes as children that never finish.                                                                                                       | packages/animator/src/stagger.ts:251 (runStagger)                                      |    13 |      0 |     3 | medium   |
| D28 | A stagger can misclassify a child from another animator as already completed.                                                                                            | packages/animator/src/stagger.ts:273 (runStagger)                                      |    13 |      0 |     3 | medium   |
| D29 | Long-running target tables stop accumulating multiple moves on the same row.                                                                                             | packages/animator/src/tableMoves.ts:90 (createTableMoves.add)                          |    13 |      0 |     1 | low      |
| D30 | Stagger calls function-valued tween endpoints as per-item callbacks.                                                                                                     | packages/animator/src/stagger.ts:288 (resolvePerItem)                                  |    13 |      0 |     1 | low      |
| D31 | A stagger's onTick overload accepts values incompatible with its implicit target.                                                                                        | packages/animator/src/staggerTypes.ts:113 (StaggerBuilder.tween)                       |    13 |      0 |     2 | medium   |
| D32 | Skinning can require a joint motion even when the weights are empty or all zero.                                                                                         | packages/animator/src/rig/skin.ts:65 (skinPath)                                        |    14 |      0 |     2 | low      |
| D33 | Editing skin weights at a fractional point index silently drops the edit.                                                                                                | packages/animator/src/rig/weightEdits.ts:23 (setJointWeights)                          |    14 |      0 |     2 | low      |
| D34 | Pausing a stagger from its factory still lets the rest of the due batch start.                                                                                           | packages/animator/src/stagger.ts:136 (fireDue)                                         |    14 |      0 |     2 | medium   |
| D35 | jointShares handles inherited joint weights differently from other skin helpers.                                                                                         | packages/animator/src/rig/weightEdits.ts:84 (jointShares)                              |    14 |      0 |     2 | low      |
| D36 | Pausing a stagger from its start event leaves its immediate children unpaused.                                                                                           | packages/animator/src/supervisor.ts:92 (supervisors)                                   |    15 |      0 |     1 | medium   |
| D37 | Callback-form staggers can accidentally animate a target item.                                                                                                           | packages/animator/src/stagger.ts:305 (perItem)                                         |    15 |      0 |     1 | medium   |
