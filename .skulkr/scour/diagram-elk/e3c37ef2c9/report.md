# diagram-elk: saturation

Repeated blind reviews of the area `diagram-elk` (6 files, 608 lines) at the frozen commit
`e3c37ef2c9`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.53, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.58. `skulkr scour report diagram-elk` rewrites this file from the ledger.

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
|   7 | codex  |        5 |   5 |       16 |  10 |   2 |       37.4 |   21.4 |    31.3% | $0.32 |    $0.29 |     1.4 |
|   8 | codex  |        4 |   2 |       18 |  10 |   4 |       28.9 |   10.9 |    26.4% | $0.35 |    $0.28 |     1.5 |
|   9 | codex  |        5 |   1 |       19 |   9 |   4 |       28.0 |    9.0 |    20.8% | $0.33 |    $0.28 |     1.5 |
|  10 | codex  |        8 |   4 |       23 |  13 |   2 |       61.0 |   38.0 |    26.7% | $0.36 |    $0.25 |     1.8 |
|  11 | codex  |        4 |   2 |       25 |  14 |   3 |       54.7 |   29.7 |    26.3% | $0.26 |    $0.24 |     1.1 |
|  12 | claude |       10 |  10 |       35 |  24 |   3 |      123.0 |   88.0 |    38.5% | $2.29 |    $0.24 |     3.8 |
|  13 | claude |        9 |   1 |       36 |  17 |  11 |       48.1 |   12.1 |    21.9% | $2.33 |    $0.29 |     4.0 |
|  14 | claude |       10 |   2 |       38 |  17 |   7 |       57.2 |   19.2 |    20.0% | $2.53 |    $0.35 |     4.5 |
|  15 | claude |        9 |   1 |       39 |  15 |   8 |       52.1 |   13.1 |    15.5% | $1.89 |    $0.39 |     3.8 |
|  16 | claude |        7 |   1 |       40 |  16 |   6 |       60.0 |   20.0 |    15.7% | $1.37 |    $0.41 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |       15 |       15.5 |    0.5 |     2.5% |       – |
| all sources    | Chao2     |        16 |       40 |       16.0 |  375.0 |    90.4% |       – |
| claude × codex | Chapman   |         – |       40 |      415.0 |  375.0 |        – |       0 |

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
| D12 | Live ELK plans leave free route endpoints on node margins instead of on the node's box                                                  | packages/diagram-elk/src/elkPlan.ts:149 (elkPlanner)                                                   |     7 |      0 |     5 | medium   |
| D13 | Inferred ports can make an orthogonal ELK route diagonal                                                                                | packages/diagram-elk/src/elkPlan.ts:200 (planFrom)                                                     |     7 |      0 |     1 | medium   |
| D14 | ELK fixes a multi-site port at its primary site even when the diagram uses another site                                                 | packages/diagram-elk/src/toElk.ts:168 (leafOf)                                                         |     7 |      0 |     4 | medium   |
| D15 | Edges between a cluster and its own member never reach ELK                                                                              | packages/diagram-elk/src/toElk.ts:55 (drawnEdges)                                                      |     7 |      0 |     1 | medium   |
| D16 | An incoming-only section chain can be stitched in the wrong order                                                                       | packages/diagram-elk/src/fromElk.ts:56 (sectionOrder)                                                  |     7 |      0 |     1 | low      |
| D17 | An orthogonal jog into the upper-left corner makes endPorts pick the top port although the route approaches leftward                    | packages/diagram-elk/src/elkPlan.ts:242 (endPorts)                                                     |     8 |      0 |     3 | medium   |
| D18 | Edge labels ELK left unplaced are read as boxes at the origin                                                                           | packages/diagram-elk/src/fromElk.ts:46 (fromElk)                                                       |     8 |      0 |     3 | low      |
| D19 | Move tolerance lets ELK publish routes for positions the diagram never applies                                                          | packages/diagram-elk/src/elkPlan.ts:191 (planFrom)                                                     |     9 |      0 |     1 | low      |
| D20 | Port inference can send a bent route back across its endpoint node                                                                      | packages/diagram-elk/src/elkPlan.ts:240 (endPorts)                                                     |    10 |      0 |     1 | medium   |
| D21 | Separately laid-out clusters lose the model-order options, so their ordered members are not kept in order                               | packages/diagram-elk/src/toElk.ts:140 (toElk)                                                          |    10 |      0 |     1 | medium   |
| D22 | The package README gives outdated instructions for ordered clusters                                                                     | packages/diagram-elk/src/toElk.ts:114 (toElk)                                                          |    10 |      0 |     1 | low      |
| D23 | Port inference leaves the plan's full route inconsistent with the applied route                                                         | packages/diagram-elk/src/elkPlan.ts:197 (planFrom)                                                     |    10 |      0 |     2 | medium   |
| D24 | The ELK adapter accepts grid settings in its layout options and silently ignores them                                                   | packages/diagram-elk/src/elkPlan.ts:37 (ElkLayoutOptions)                                              |    11 |      0 |     1 | low      |
| D25 | Cluster member lists can be ignored during ELK conversion                                                                               | packages/diagram-elk/src/toElk.ts:107 (toElk)                                                          |    11 |      0 |     1 | medium   |
| D26 | An edge naming a corner port is detoured around the box even though ELK already ended it on that port                                   | packages/diagram-elk/src/elkEnds.ts:46 (pickPort, with faceOf at :152)                                 |    12 |      5 |     0 | high     |
| D27 | Settling a polyline route's end slides its bend through the node or past the next rank                                                  | packages/diagram-elk/src/elkEnds.ts:89 (ontoPort)                                                      |    12 |      5 |     0 | high     |
| D28 | Clusters ignore the chosen algorithm and direction whenever the algorithm is not layered                                                | packages/diagram-elk/src/toElk.ts:211 (inheritedOf)                                                    |    12 |      4 |     0 | high     |
| D29 | Root options such as edge routing and layering strategy never reach clusters in the default hierarchy mode                              | packages/diagram-elk/src/toElk.ts:213 (inheritedOf)                                                    |    12 |      3 |     0 | medium   |
| D30 | A cluster end's route is not the line the applied plan draws                                                                            | packages/diagram-elk/src/elkPlan.ts:215 (planFrom)                                                     |    12 |      3 |     0 | medium   |
| D31 | The path around a box is slanted when ELK's end sits far out in a wide margin                                                           | packages/diagram-elk/src/elkEnds.ts:101 (around, `out`)                                                |    12 |      3 |     0 | medium   |
| D32 | Clearance around a box comes from nodeGap alone, so a detour can overshoot the next bend, hit the next rank, or run along the box       | packages/diagram-elk/src/elkPlan.ts:203 (planFrom)                                                     |    12 |      4 |     0 | medium   |
| D33 | A straight edge gains spurious waypoints from floating-point noise between ELK's end and the port                                       | packages/diagram-elk/src/elkEnds.ts:87 (ontoPort)                                                      |    12 |      5 |     0 | medium   |
| D34 | An end that names no port ignores the other places a port with sites may sit                                                            | packages/diagram-elk/src/elkPlan.ts:247 (drawnEnds)                                                    |    12 |      3 |     0 | medium   |
| D35 | A straight route from a port with sites can be drawn from a different site than the plan's                                              | packages/diagram-elk/src/elkPlan.ts:215 (planFrom)                                                     |    12 |      2 |     0 | low      |
| D36 | A reordering cluster's member order is not enforced under the default options                                                           | packages/diagram-elk/src/toElk.ts:153 (toElk, `rootOptions` and `inherited`)                           |    13 |      2 |     0 | high     |
| D37 | Moving a route end to its port shifts a long leg sideways through nodes the route was clear of                                          | packages/diagram-elk/src/elkEnds.ts:89 (ontoPort)                                                      |    14 |      2 |     0 | high     |
| D38 | Named ports on a node with a margin get the wrong side in ELK, because the port's side is never passed                                  | packages/diagram-elk/src/toElk.ts:235 (leafOf)                                                         |    14 |      3 |     0 | high     |
| D39 | Naming one port on a node puts every other edge end on that node at its corner                                                          | packages/diagram-elk/src/toElk.ts:204 (leafOf)                                                         |    15 |      1 |     0 | medium   |
| D40 | A port at a node's center, or one with no direction, is treated as being on the top face, so wires detour around the node               | packages/diagram-elk/src/elkEnds.ts:52 (pickPort), with faceOf at :150                                 |    16 |      1 |     0 | medium   |
