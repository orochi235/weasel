# diagram.effect.looks: saturation

Repeated blind reviews of the area `diagram.effect.looks` (8 files, 870 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report diagram.effect.looks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.33 |    $0.07 |     1.4 |
|   3 | codex  |        6 |   5 |       12 |  11 |   1 |       30.3 |   18.3 |    77.6% | $0.32 |    $0.07 |     1.2 |
|   4 | codex  |        8 |   5 |       17 |  14 |   2 |       53.8 |   36.8 |    60.9% | $0.34 |    $0.07 |     1.6 |
|   5 | codex  |       11 |   2 |       19 |   9 |   8 |       23.1 |    4.0 |    19.5% | $0.41 |    $0.08 |     2.0 |
|   6 | codex  |        5 |   0 |       19 |   8 |   7 |       22.8 |    3.8 |    16.0% | $0.36 |    $0.10 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       19 |       22.9 |    3.9 |    16.7% |       – |
| all sources | Chao2     |         7 |       19 |        6.0 |    3.9 |    16.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                          | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|------:|------:|----------|
| D1  | Main chain follows type-incompatible (flagged) data wires, letting a broken connection set the rack's main line and chain reorder | packages/diagram/src/effect/mainChain.ts:12                    |     1 |     1 | –        |
| D2  | Box placement misses valid free slots that lie between scan steps                                                                 | packages/diagram/src/effect/place.ts:27 (freeSpot)             |     2 |     5 | medium   |
| D3  | Rack collapse invents a decision exit when both wires use the same output                                                         | packages/diagram/src/effect/mainChain.ts:74 (skipDecisions)    |     2 |     2 | medium   |
| D4  | Collapsed rack decisions paint their outputs in the input type's color                                                            | packages/diagram/src/effect/rack.ts:118 (rackWires)            |     2 |     2 | medium   |
| D5  | Repeated IDs in a custom rack chain desynchronize ports from stage placement                                                      | packages/diagram/src/effect/rack.ts:190 (rack)                 |     2 |     2 | medium   |
| D6  | Lanes chooses wire label positions from a different path than the one drawn under the avoid router                                | packages/diagram/src/effect/lanesRoutes.ts:307 (routeWires)    |     2 |     2 | medium   |
| D7  | Lanes falls back to an unchecked label position when clearance fails                                                              | packages/diagram/src/effect/lanesRoutes.ts:327 (routeWires)    |     2 |     3 | medium   |
| D8  | Lanes tests label clearance using different typography from the rendered scene                                                    | packages/diagram/src/effect/lanesRoutes.ts:276 (routeWires)    |     3 |     2 | medium   |
| D9  | Unrelated cluster boxes are missing from label keep-outs                                                                          | packages/diagram/src/effect/lanesRoutes.ts:297 (routeWires)    |     3 |     3 | medium   |
| D10 | A collapsed rack skip attaches to an unrelated port type                                                                          | packages/diagram/src/effect/rack.ts:171 (portsOf)              |     3 |     1 | low      |
| D11 | Route validity ignores the alternate port sites used by the rendered wire                                                         | packages/diagram/src/effect/lookRoutes.ts:60 (wireEnds)        |     3 |     4 | medium   |
| D12 | The main-chain walk can overflow the stack on a long linear pipeline                                                              | packages/diagram/src/effect/mainChain.ts:33 (mainChain)        |     3 |     2 | low      |
| D13 | Forward lanes wires cannot detour around a cluster between adjacent columns                                                       | packages/diagram/src/effect/lanesRoutes.ts:97 (laneCourse)     |     4 |     1 | medium   |
| D14 | Rack collapse drops an explicit label from the through wire                                                                       | packages/diagram/src/effect/rack.ts:117 (rackWires)            |     4 |     1 | medium   |
| D15 | Rack skip detection can collapse a control output into a data bypass                                                              | packages/diagram/src/effect/mainChain.ts:74 (skipDecisions)    |     4 |     1 | medium   |
| D16 | Vertical rack decisions still use horizontal signal ports                                                                         | packages/diagram/src/effect/rack.ts:201 (rack)                 |     4 |     1 | medium   |
| D17 | Hand-routed lanes wires retain label stations computed for the old route                                                          | packages/diagram/src/effect/lookRoutes.ts:84 (applyLookRoutes) |     4 |     1 | medium   |
| D18 | Collapsing a rack decision can give the through wire the same scene ID as an existing direct wire                                 | packages/diagram/src/effect/rack.ts:117 (rackWires)            |     5 |     2 | medium   |
| D19 | Parallel wires without IDs that share the same ends collide in the node graph                                                     | packages/diagram/src/effect/nodeGraph.ts:32 (nodeGraph)        |     5 |     1 | medium   |
