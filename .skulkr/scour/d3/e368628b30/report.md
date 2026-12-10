# d3: saturation

Repeated blind reviews of the area `d3` (14 files, 1318 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.44. `skulkr scour report d3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.2 |
|   2 | claude |        4 |   3 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $1.36 |    $0.25 |     3.4 |
|   3 | claude |        7 |   2 |        8 |   3 |   4 |        8.8 |    0.8 |     9.2% | $0.91 |    $0.30 |     3.3 |
|   4 | claude |        5 |   2 |       10 |   5 |   2 |       14.7 |    4.7 |    20.8% | $1.51 |    $0.39 |     5.3 |
|   5 | claude |        3 |   0 |       10 |   5 |   1 |       14.0 |    4.0 |    20.7% | $0.89 |    $0.48 |     3.2 |
|   6 | claude |        5 |   3 |       13 |   7 |   2 |       23.2 |   10.2 |    23.3% | $1.02 |    $0.45 |     3.7 |
|   7 | claude |        5 |   0 |       13 |   4 |   5 |       14.4 |    1.4 |     9.1% | $1.25 |    $0.55 |     4.8 |
|   8 | codex  |        1 |   0 |       13 |   4 |   5 |       14.4 |    1.4 |     9.2% | $0.15 |    $0.56 |     0.2 |
|   9 | codex  |       14 |   9 |       22 |  11 |   6 |       31.0 |    9.0 |    21.0% | $0.25 |    $0.34 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |         9 |       22 |        9.0 |   11.7 |    34.7% |       – |
| codex × claude | Chapman   |         – |       22 |       33.7 |   11.7 |        – |       5 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                                                                | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A throwing pose or delay callback during end() leaves scheduled set, so later items never launch and a second end() returns a promise that never resolves              | packages/d3/src/transition.ts:232 (schedule/end)                                                                     |     1 |     1 |      4 | medium   |
| D2  | A start listener that interrupts its own transition still lets spawn launch the tween, which writes to a live node and can interrupt a competing transition            | packages/d3/src/transitionRuns.ts:51 (spawn/prepare)                                                                 |     1 |     3 |      2 | medium   |
| D3  | interrupt(name) on a stale selection matches only by ID and cancels a replacement node's transition under the reused ID                                                | packages/d3/src/selection.ts:64 (interrupt)                                                                          |     1 |     2 |      0 | medium   |
| D4  | A transition chained after a parent that dropped an item never ends and leaves that item tracked on its node                                                           | packages/d3/src/transition.ts:265 (makeStage, chain); packages/d3/src/transition.ts:236 (schedule, child branch)     |     2 |     1 |      6 | medium   |
| D5  | The first transition after a join tweens from the join-time pose, so a node still moving under an older transition jumps back when the new one starts                  | packages/d3/src/transition.ts:73 (seedFromPoses); packages/d3/src/bind.ts:156 (priorPosesOf)                         |     2 |     0 |      2 | medium   |
| D6  | An update datum whose .pose() returns undefined writes an undefined pose, while an entering datum with the same answer is refused                                      | packages/d3/src/bind.ts:146 (joinValues); packages/d3/src/bind.ts:186 (applyJoin)                                    |     2 |     0 |      3 | low      |
| D7  | A custom tween over a numeric array or record with no interpolate throws on its first tick                                                                             | packages/d3/src/transitionTweens.ts:64 (customTweenJob)                                                              |     3 |     0 |      2 | medium   |
| D8  | A user callback that throws while an item starts (runItem → prepare) leaves the transition hung, never ending                                                          | packages/d3/src/transition.ts:204 (runItem → prepare → itemEnds/itemJobs)                                            |     3 |     1 |      2 | medium   |
| D9  | A pose transition between path poses that pathPoseDescriptor.lerp cannot pair dies on its first frame and leaves the node at its pre-join pose                         | packages/d3/src/transitionTweens.ts:41 (poseTweenJob interpolate); packages/d3/src/transition.ts:84 (seedFromPoses)  |     4 |     0 |      1 | medium   |
| D10 | Two transitions chained off one stage interrupt each other, and both report 'interrupt'                                                                                | packages/d3/src/transitionRuns.ts:64 (launch); packages/d3/src/transition.ts:270 (chain)                             |     4 |     0 |      1 | low      |
| D11 | An earlier-created transition that starts on a node interrupts a later-created transition still waiting on it, the reverse of d3's rule that the newer transition wins | packages/d3/src/transitionRuns.ts:66 (launch → interruptNode); packages/d3/src/liveTransitions.ts:24 (interruptNode) |     6 |     0 |      2 | medium   |
| D12 | A chained transition whose root refuses (no lerp) stays scheduled, so a second end() returns a promise that never settles                                              | packages/d3/src/transition.ts:208 (makeStage schedule)                                                               |     6 |     1 |      1 | medium   |
| D13 | A lazy exit chain with .remove() that starts after a later join has reclaimed its key deletes the rebound node                                                         | packages/d3/src/bind.ts:84 (join → cancelPendingRemoval); packages/d3/src/transitionRemoval.ts:34 (arm)              |     6 |     0 |      2 | low      |
| D14 | Locking a node before its exit finishes leaves end() pending.                                                                                                          | packages/d3/src/transitionProgress.ts:66 (createTransitionProgress)                                                  |     9 |     1 |      0 | medium   |
| D15 | Locking a node between the join and transition start leaves the transition partially scheduled.                                                                        | packages/d3/src/transition.ts:267 (makeStage)                                                                        |     9 |     1 |      0 | medium   |
| D16 | A failed join can permanently cancel a running exit.                                                                                                                   | packages/d3/src/bind.ts:85 (d3Bind)                                                                                  |     9 |     1 |      0 | medium   |
| D17 | An exit callback can cause the merged selection to adopt a replacement node.                                                                                           | packages/d3/src/bind.ts:91 (d3Bind)                                                                                  |     9 |     1 |      0 | low      |
| D18 | During synchronous scene notification, a seed pose write can reach a replacement node.                                                                                 | packages/d3/src/transition.ts:84 (seedFromPoses)                                                                     |     9 |     1 |      0 | low      |
| D19 | A delay callback that interrupts its own transition can still leave a timer installed.                                                                                 | packages/d3/src/transitionRuns.ts:81 (createItemRuns)                                                                |     9 |     1 |      0 | low      |
| D20 | Entering without a payload mapper can write data that violates the scene's data type.                                                                                  | packages/d3/src/bind.ts:150 (joinValues)                                                                             |     9 |     1 |      0 | medium   |
| D21 | Sparse input creates phantom items that prevent the transition from ending.                                                                                            | packages/d3/src/bind.ts:237 (keysOf)                                                                                 |     9 |     1 |      0 | low      |
| D22 | A duration-only transition keeps running after its node is removed.                                                                                                    | packages/d3/src/transition.ts:153 (itemJobs)                                                                         |     9 |     1 |      0 | low      |
