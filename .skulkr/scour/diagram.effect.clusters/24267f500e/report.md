# diagram.effect.clusters: saturation

Repeated blind reviews of the area `diagram.effect.clusters` (6 files, 760 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.41, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.41. `skulkr ledger report diagram.effect.clusters` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.41 |    $0.08 |     1.9 |
|   3 | codex  |        3 |   0 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $0.49 |    $0.15 |     2.2 |
|   4 | codex  |        6 |   3 |       10 |   7 |   0 |       25.8 |   15.8 |    39.4% | $0.56 |    $0.16 |     2.8 |
|   5 | codex  |        5 |   0 |       10 |   5 |   2 |       15.0 |    5.0 |    19.8% | $0.48 |    $0.21 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        9 |       12.0 |    3.0 |    15.0% |       – |
| all sources | Chao2     |        24 |       12 |        5.0 |   11.7 |    29.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                             | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Pipeline import accepts negative and nonfinite page width/height because they go through the generic numeric check | packages/diagram/src/effect/docShape.ts:100                            |     1 |     1 | –        |
| D2  | Renaming a cluster whose label has leading or trailing spaces records a 'Rename group' edit when nothing changed   | packages/diagram/src/effect/clusterTitle.tsx:44 (useClusterTitle done) |     – |     0 | low      |
| D3  | typeColors uses up a series color for every type that already has its own color, so later types get shifted colors | packages/diagram/src/effect/draw.ts:73 (typeColors)                    |     – |     0 | low      |
| D4  | A cluster title press can pick a different cluster                                                                 | packages/diagram/src/effect/clusterOrder.ts:96 (clusterSlotsAt)        |     2 |     4 | medium   |
| D5  | A pending rename can restore a stale title without any typing                                                      | packages/diagram/src/effect/clusterTitle.tsx:43 (useClusterTitle)      |     2 |     4 | medium   |
| D6  | A wire ID matching a generated cluster title crashes the drawing                                                   | packages/diagram/src/effect/draw.ts:146 (drawableWires)                |     2 |     4 | medium   |
| D7  | Decision wires sharing a destination contradict the compact look's documented line count                           | packages/diagram/src/effect/compact.ts:54 (lines)                      |     2 |     1 | low      |
| D8  | Moving a cluster leaves its wire label reset point behind                                                          | packages/diagram/src/effect/clusterHandlers.ts:46 (dragEdit)           |     2 |     1 | medium   |
| D9  | Imported pipelines with duplicate page IDs fail after the reader accepts them                                      | packages/diagram/src/effect/docShape.ts:116 (readEffectDoc)            |     2 |     1 | medium   |
| D10 | Moving two clusters together leaves their connecting wire's waypoints behind                                       | packages/diagram/src/effect/clusterHandlers.ts:46 (dragEdit)           |     4 |     1 | medium   |
| D11 | Compact drops the only authored label on a merged connection                                                       | packages/diagram/src/effect/compact.ts:72 (compact)                    |     4 |     2 | low      |
| D12 | The document reader accepts nonfinite stage positions from saved files                                             | packages/diagram/src/effect/docShape.ts:47 (vec2)                      |     4 |     2 | medium   |
