# simulation: saturation

Repeated blind reviews of the area `simulation` (8 files, 696 lines) at the frozen commit
`ae5848da64`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.77. `skulkr scour report simulation` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.79 |    $0.79 |     2.2 |
|   2 | claude |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.69 |    $0.74 |     2.1 |
|   3 | claude |        3 |   2 |        4 |   2 |   2 |        4.7 |    0.7 |    16.7% | $0.83 |    $0.58 |     2.8 |
|   4 | claude |        0 |   0 |        4 |   2 |   2 |        4.8 |    0.8 |    20.0% | $0.51 |    $0.71 |     2.5 |
|   5 | claude |        0 |   0 |        4 |   2 |   2 |        4.8 |    0.8 |    22.2% | $0.57 |    $0.85 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        4 |        4.8 |    0.8 |    22.2% |       – |
| all sources | Chao2     |         5 |        4 |        5.0 |    0.8 |    22.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                          | first | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A clock-driven simulation runs every owed step in one frame, with no cap, so a clock that jumps forward hangs the page             | packages/simulation/src/useSteps.ts:52 (useSteps, the `clock.onFrame` handler) |     1 |      2 | medium   |
| D2  | A node with no position is primed to (0, 0) instead of d3's phyllotaxis placement, so every unplaced node starts at the same point | packages/simulation/src/createSimulation.ts:103 (prime)                        |     2 |      2 | medium   |
| D3  | A pinned node is not moved to its pin position before the first tick                                                               | packages/simulation/src/createSimulation.ts:96 (prime)                         |     3 |      1 | low      |
| D4  | When no valid step exists, a clock that moved backward still yields one owed step                                                  | packages/simulation/src/clockSteps.ts:22 (createClockSteps / owed)             |     3 |      1 | low      |
