# core.animation.behaviors: saturation

Repeated blind reviews of the area `core.animation.behaviors` (10 files, 1006 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (12.6%). The next defect should cost about $1.21. `skulkr scour report core.animation.behaviors` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.45 |     0.1 |
|   3 | codex  |        1 |   0 |        1 |   0 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $0.67 |     0.2 |
|   4 | codex  |        1 |   1 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.21 |    $0.44 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        3 |        3.8 |    0.8 |    26.7% |       – |
| claude      | Chao2     |        23 |        8 |        9.4 |    1.4 |     8.6% |       – |
| all sources | Chao2     |        28 |       11 |        4.0 |    4.8 |    12.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                                                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A coast on a set-pose-only adapter treats its own release-pose write as an external edit and drops the node on the first tick                                    | packages/core/src/animation/behaviors/coastByWrite.ts:51 (coastByWrite)                                                                   |     1 |     3 | medium   |
| D2  | Data target lookup returns an active cached target for a removed node instead of undefined                                                                       | packages/core/src/animation/dataTarget.ts:73                                                                                              |     4 |     1 | –        |
| D3  | Path motion applies only rotation to the anchor offset, ignoring skew/stretch in the pose's linear transform, so an off-center anchor is displaced from the path | packages/core/src/animation/pathMotion.ts:72                                                                                              |     – |     0 | medium   |
| D4  | coastByWrite never ends a 'stop' coast early when a dragged id has no release pose                                                                               | packages/core/src/animation/behaviors/coastByWrite.ts:72-96 (onTick)                                                                      |     – |     0 | –        |
| D5  | coastByWrite never hears an outside cancel of its decay, so the preview stays up, the flick goes unrecorded and the coast stays in `coasts`                      | packages/core/src/animation/behaviors/coastByWrite.ts:61 (coastByWrite, animator.decay call)                                              |     – |     0 | –        |
| D6  | A coast interrupted by springPose records the interrupter's destination as the flick and writes the document back to the drag origin under it                    | packages/core/src/animation/behaviors/coastOnTargets.ts:162 (watch → halted), :106 (halted), :52 (flickOps)                               |     – |     0 | –        |
| D7  | A node that has dropped out of a multi-node coast still stops the whole coast when dragged again, because the coast keeps the full draggedIds list               | packages/core/src/animation/behaviors/momentum.ts:114 (onStart); coastByWrite.ts:43 / coastOnTargets.ts:146 (ids: ctx.draggedIds.slice()) |     – |     0 | –        |
| D8  | A momentum coast on pose targets runs under its own coastKey rather than `pose:<id>`, so cancelKey/isActive/pauseKey on the node miss the running coast          | packages/core/src/animation/behaviors/coastOnTargets.ts:93 (cancelKey from coastKey())                                                    |     – |     0 | –        |
| D9  | momentum selects pose targets using one descriptor default but coasts them using a different one                                                                 | packages/core/src/animation/behaviors/momentum.ts:104 (targetsOf) vs :82                                                                  |     – |     0 | –        |
| D10 | The coasts' still-ours check compares only unrotated bounds, so a rotation-only write by another writer goes unnoticed and gets overwritten                      | packages/core/src/animation/behaviors/coastOnTargets.ts:75 (ours), packages/core/src/animation/behaviors/coastByWrite.ts:32 (stillOurs)   |     – |     0 | –        |
| D11 | createDepartures drops every leaving ghost mid-fade when the seat's transition object changes                                                                    | packages/core/src/animation/departures.ts:82 (createDepartures, carrierOf)                                                                |     – |     0 | –        |
