# core.core.scene.nodes: saturation

Repeated blind reviews of the area `core.core.scene.nodes` (13 files, 1500 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). No new defect is expected. `skulkr scour report core.core.scene.nodes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.70 |    $0.35 |     1.2 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.59 |    $0.64 |     1.5 |
|   3 | claude |        3 |   1 |        3 |   1 |   1 |        3.0 |    0.0 |     8.3% | $0.67 |    $0.65 |     3.9 |
|   4 | claude |        3 |   1 |        4 |   1 |   1 |        4.0 |    0.0 |     6.7% | $0.98 |    $0.73 |     2.7 |
|   5 | claude |        2 |   1 |        5 |   1 |   2 |        5.2 |    0.2 |     4.2% | $0.89 |    $0.76 |     3.0 |
|   6 | codex  |        1 |   0 |        5 |   0 |   3 |        5.0 |    0.0 |     0.0% | $0.22 |    $0.81 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         5 |        5 |        5.2 |    0.2 |     4.2% |       – |
| all sources    | Chao2     |         7 |        5 |        6.0 |    0.0 |     0.0% |       – |
| claude × codex | Chapman   |         – |        5 |        5.0 |    0.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                        | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A `dependsOn: 'children'` container that holds a derived node does not refit when that node's source moves | packages/core/src/core/scene/nodeStore.ts:104 (invalidateDependents)         |     1 |      3 |     0 | medium   |
| D2  | createNestedHitTester picks hidden and locked nodes                                                        | packages/core/src/core/scene/nestedHit.ts:68 (hitLeaf)                       |     1 |      4 |     0 | medium   |
| D3  | Replaying a persisted `kit:remove` restores a layout that is not registered as an object with no methods   | packages/core/src/core/scene/nodeStore.ts:238 (restoreNodeFunctions)         |     3 |      2 |     0 | low      |
| D4  | createNestedHitTester's outermost pick returns a page or the page run instead of a pickable node           | packages/core/src/core/scene/nestedHit.ts:83 (pickOutermost / pickBest)      |     4 |      2 |     0 | medium   |
| D5  | createNestedHitTester's outermost pick can climb to a locked ancestor and return it as the pick            | packages/core/src/core/scene/nestedHit.ts:83 (pickOutermost), :88 (pickBest) |     5 |      1 |     1 | medium   |
