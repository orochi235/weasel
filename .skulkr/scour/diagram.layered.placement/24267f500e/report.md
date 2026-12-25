# diagram.layered.placement: saturation

Repeated blind reviews of the area `diagram.layered.placement` (8 files, 1162 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report diagram.layered.placement` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        0 |   0 |   0 |          – |      – |        – | $0.14 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.36 |    $0.06 |     1.6 |
|   3 | codex  |        6 |   1 |        9 |   4 |   5 |       10.1 |    1.1 |    12.7% | $0.32 |    $0.09 |     1.3 |
|   4 | codex  |        6 |   2 |       11 |   6 |   2 |       17.8 |    6.8 |    25.8% | $0.34 |    $0.11 |     1.4 |
|   5 | codex  |        6 |   0 |       11 |   4 |   3 |       13.1 |    2.1 |    11.6% | $0.33 |    $0.14 |     1.5 |
|   6 | codex  |        4 |   0 |       11 |   4 |   3 |       13.2 |    2.2 |    10.6% | $0.28 |    $0.16 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       11 |       13.3 |    2.3 |    11.0% |       – |
| all sources | Chao2     |         7 |       11 |        6.0 |    2.3 |    11.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                           | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | An unheld pin stays at its authored position and can block other edges' routes, because clearance checks only the planned slot reserved for it | packages/diagram/src/layered/plan.ts:178                        |     1 |     2 | medium   |
| D2  | Crossing counter misses intersections that fall at interior sample points                                                                      | packages/diagram/src/layered/overlaps.ts:107 (crossing)         |     2 |     5 | medium   |
| D3  | Box overlap checks miss wires that cross a box between samples                                                                                 | packages/diagram/src/layered/overlaps.ts:62 (wiresThroughBoxes) |     2 |     5 | low      |
| D4  | Raw cluster membership can crash the wire overlap checker                                                                                      | packages/diagram/src/layered/overlaps.ts:95 (membersOf)         |     2 |     4 | low      |
| D5  | Crossed placeholder runs hide conflicts with later hops                                                                                        | packages/diagram/src/layered/place.ts:133 (markConflicts)       |     2 |     1 | low      |
| D6  | Layered layout uses up one-shot pin iterables before it places nodes                                                                           | packages/diagram/src/layered/plan.ts:74 (layeredPlan)           |     2 |     1 | medium   |
| D7  | A settling pass drops authored waypoint seeds                                                                                                  | packages/diagram/src/layered/plan.ts:93 (routed)                |     2 |     2 | medium   |
| D8  | Level routing publishes replacement routes for edges that have authored routes                                                                 | packages/diagram/src/layered/plan.ts:201 (planPass)             |     2 |     1 | medium   |
| D9  | Horizontal route waypoints ignore cluster minimum width                                                                                        | packages/diagram/src/layered/reach.ts:35 (boxReach)             |     2 |     5 | medium   |
| D10 | Network simplex ranking scans every arc for every tree edge even when the tree is already optimal, wasting quadratic work                      | packages/diagram/src/layered/rank.ts:157 (simplex)              |     3 |     2 | low      |
| D11 | Settled routes can be built against a node position that is left out of the returned moves, so the routes and the published positions disagree | packages/diagram/src/layered/plan.ts:82 (layeredPlan)           |     4 |     2 | medium   |
| D12 | Ports that sit close together are treated as one shared port, so real crossings between their wires are left out of crossing counts            | packages/diagram/src/layered/overlaps.ts:123 (crossingPairs)    |     4 |     1 | low      |
