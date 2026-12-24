# diagram.hops: saturation

Repeated blind reviews of the area `diagram.hops` (10 files, 797 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report diagram.hops` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.13 |    $0.15 |     0.1 |
|   3 | codex  |        8 |   8 |       10 |  10 |   0 |       40.0 |   30.0 |    90.0% | $0.31 |    $0.06 |     1.4 |
|   4 | codex  |        7 |   3 |       13 |   9 |   4 |       20.6 |    7.6 |    40.8% | $0.34 |    $0.07 |     1.4 |
|   5 | codex  |        6 |   1 |       14 |   8 |   3 |       22.5 |    8.5 |    29.3% | $0.31 |    $0.09 |     1.4 |
|   6 | codex  |        5 |   0 |       14 |   8 |   1 |       25.7 |   11.7 |    27.2% | $0.30 |    $0.11 |     1.3 |
|   7 | codex  |        7 |   2 |       16 |   9 |   2 |       33.4 |   17.4 |    23.9% | $0.34 |    $0.12 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       23.8 |    9.8 |    18.6% |       – |
| all sources | Chao2     |         7 |       16 |        7.0 |   17.4 |    23.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                    | where                                                                      | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Unlocking a connector whose route disappeared while locked leaves obsolete stored hops, because the freed-ID filter drops IDs lacking a polyline and skips the required empty write       | packages/diagram/src/hops/install.ts:143                                   |     1 |     1 | low      |
| D2  | A connector locked when jumps were turned off keeps its stored hops after an editor remount, because the deferred-clear set is in memory only and the new installer never reconciles them | packages/diagram/src/hops/install.ts:89                                    |     2 |     1 | –        |
| D3  | Pasting a connector can restore stored line jumps while the destination has them turned off                                                                                               | packages/diagram/src/hops/install.ts:114 (installHops, pass)               |     3 |     1 | medium   |
| D4  | Removing a locked connector can leave its deferred ID in the hop pass indefinitely                                                                                                        | packages/diagram/src/hops/install.ts:145 (installHops, pass)               |     3 |     4 | low      |
| D5  | A single hop can draw on two legs of a narrow hairpin                                                                                                                                     | packages/diagram/src/hops/draw.ts:58 (placedOn)                            |     3 |     5 | low      |
| D6  | The incremental benchmark reports the upper middle sample as the median                                                                                                                   | packages/diagram/src/hops/hops.bench.ts:25 (median)                        |     3 |     1 | low      |
| D7  | Undo can lose the deferred hop clear for a locked connector                                                                                                                               | packages/diagram/src/hops/install.ts:173 (installHops, scene subscription) |     3 |     5 | medium   |
| D8  | Replacing a connector's data can erase its hops without changing its route, and they are not restored                                                                                     | packages/diagram/src/hops/install.ts:128 (installHops, pass)               |     3 |     2 | medium   |
| D9  | Nested specs can put the jump on the connector drawn underneath instead of the one on top                                                                                                 | packages/diagram/src/hops/specHops.ts:38 (createSpecHops)                  |     3 |     4 | medium   |
| D10 | A scene with two registered edge routers can calculate hops off the rendered routes                                                                                                       | packages/diagram/src/hops/sceneEdges.ts:40 (edgePolylines)                 |     3 |     2 | medium   |
| D11 | A crossing at a lower connector's bend can lose its hop                                                                                                                                   | packages/diagram/src/hops/crossings.ts:127 (edgeHops)                      |     4 |     4 | medium   |
| D12 | Reinstalling with jumps enabled can preserve missing or outdated hops                                                                                                                     | packages/diagram/src/hops/install.ts:163 (installHops)                     |     4 |     1 | medium   |
| D13 | Spec hops ignore the composition used to place nested endpoints                                                                                                                           | packages/diagram/src/hops/specHops.ts:21 (createSpecHops)                  |     4 |     1 | medium   |
| D14 | The spec hop pass ignores an edge's custom router, so hops are computed off the route actually drawn                                                                                      | packages/diagram/src/hops/specHops.ts:19 (createSpecHops)                  |     5 |     1 | medium   |
| D15 | Departing or reordered children can leave jumps on an obsolete route                                                                                                                      | packages/diagram/src/hops/sceneEdges.ts:61 (movesWith)                     |     7 |     1 | medium   |
| D16 | An untracked switch-off of jumps leaves stored jumps in place even after the next tracked edit                                                                                            | packages/diagram/src/hops/install.ts:114 (pass)                            |     7 |     1 | medium   |
