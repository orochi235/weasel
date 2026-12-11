# diagram-elk: saturation

Repeated blind reviews of the area `diagram-elk` (5 files, 608 lines) at the frozen commit
`e3c37ef2c9`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report diagram-elk` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.98 |    $0.20 |     2.2 |
|   2 | claude |        3 |   1 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $0.67 |    $0.27 |     2.0 |
|   3 | claude |        5 |   2 |        8 |   5 |   1 |       11.3 |    3.3 |    32.1% | $0.85 |    $0.31 |     2.9 |
|   4 | claude |        6 |   1 |        9 |   4 |   2 |       12.0 |    3.0 |    15.8% | $0.84 |    $0.37 |     2.8 |
|   5 | claude |        5 |   1 |       10 |   4 |   2 |       13.2 |    3.2 |    13.3% | $0.89 |    $0.42 |     2.9 |
|   6 | codex  |        1 |   1 |       11 |   5 |   2 |       16.2 |    5.2 |    17.2% | $0.15 |    $0.40 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |         6 |       11 |        6.0 |   10.0 |    47.6% |       – |
| claude × codex | Chapman   |         – |       11 |       21.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                                  | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A short-form id for the forced root-coordinate options sits beside the forced one, so `fromElk` can read positions in the wrong frame   | packages/diagram-elk/src/elkPlan.ts:73 (elkRootOptions / shortIds)                                     |     1 |      1 |     0 | low      |
| D2  | Short-form spacing and node-placement options never reach clusters                                                                      | packages/diagram-elk/src/toElk.ts:172 (spacingOf), packages/diagram-elk/src/elkPlan.ts:84 (shortIds)   |     1 |      5 |     0 | low      |
| D3  | Non-orthogonal edge routing is read as a polyline, and spline control points become waypoints                                           | packages/diagram-elk/src/fromElk.ts:46 (fromElk), packages/diagram-elk/src/elkPlan.ts:228 (pulledOnto) |     1 |      3 |     0 | medium   |
| D4  | `endPorts` sorts ports and the met point onto faces of the footprint, not the node's box                                                | packages/diagram-elk/src/elkPlan.ts:199 (endPorts → nearest)                                           |     1 |      5 |     0 | medium   |
| D5  | `toElk` reads a missing direction as down, but ELK's layered default is right                                                           | packages/diagram-elk/src/toElk.ts:194 (crossAxis)                                                      |     1 |      1 |     0 | low      |
| D6  | pulledOnto clamps only the coordinate along the last leg, so an edge end inside a margin node's margin is left outside the node's box   | packages/diagram-elk/src/elkPlan.ts:256 (pulledOnto)                                                   |     2 |      3 |     0 | medium   |
| D7  | toElk reads direction, algorithm and hierarchy handling only under their `elk.`-prefixed ids, so options given by short id are ignored  | packages/diagram-elk/src/toElk.ts:183 (enumOption, used by crossAxis and minimumTransposed)            |     3 |      1 |     0 | low      |
| D8  | With hierarchyHandling SEPARATE_CHILDREN, clusters get no direction or algorithm, yet label placement and minimums assume the root's    | packages/diagram-elk/src/toElk.ts:118 (boxOf), packages/diagram-elk/src/toElk.ts:162 (spacingOf)       |     3 |      2 |     0 | low      |
| D9  | Authored edges are still handed to ELK, which reserves space for them in every rank they cross, unlike the diagram's own layered layout | packages/diagram-elk/src/toElk.ts:120 (toElk, elkEdges)                                                |     4 |      2 |     0 | medium   |
| D10 | toElk drops a cluster's `ordered` member order, so ELK lays out its members without it                                                  | packages/diagram-elk/src/toElk.ts:128 (toElk, boxOf/root children)                                     |     5 |      1 |     0 | low      |
| D11 | A throw while constructing ELK after a successful import leaves a rejected promise cached, so later layouts never retry                 | packages/diagram-elk/src/elkPlan.ts:108 (default runner cache)                                         |     6 |      0 |     1 | p3       |
