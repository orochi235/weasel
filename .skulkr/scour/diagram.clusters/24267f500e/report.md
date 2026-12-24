# diagram.clusters: saturation

Repeated blind reviews of the area `diagram.clusters` (9 files, 1301 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.33, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.95). The next defect should cost about $0.11. `skulkr scour report diagram.clusters` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.30 |    $0.05 |     1.2 |
|   3 | codex  |        7 |   3 |       11 |   7 |   4 |       15.1 |    4.1 |    29.7% | $0.34 |    $0.07 |     1.7 |
|   4 | codex  |        6 |   0 |       11 |   3 |   6 |       11.6 |    0.6 |     6.1% | $0.31 |    $0.10 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       10 |       10.2 |    0.2 |     2.5% |       – |
| all sources | Chao2     |        14 |       12 |        4.0 |    1.2 |    14.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Migration replaces an existing `cluster` value with the legacy `group` value when both are present, losing the current cluster and its layout settings | packages/diagram/src/clusterUpgrade.ts:23                                                  |     1 |     1 | –        |
| D2  | Layered and tree layouts reserve no room for a cluster's minWidth when ranks run along x, so a titled cluster's box overlaps the next rank             | packages/diagram/src/cluster.ts:95 (rankGaps), packages/diagram/src/cluster.ts:340 (widen) |     – |     0 | medium   |
| D3  | A cluster on the line prevents its nested clusters from clearing each other's members                                                                  | packages/diagram/src/chainClusters.ts:112 (clearColumns)                                   |     2 |     2 | medium   |
| D4  | Side tracks cross when two ports feed the same pair of nodes in reverse order                                                                          | packages/diagram/src/chainRoutes.ts:76 (turning)                                           |     2 |     2 | medium   |
| D5  | Internal links to nested clusters are ignored when choosing a parent's entry and exit members                                                          | packages/diagram/src/cluster.ts:360 (expandClusterEdges)                                   |     2 |     3 | medium   |
| D6  | Expanded cluster edge IDs can collide with real edge IDs                                                                                               | packages/diagram/src/cluster.ts:395 (expandClusterEdges)                                   |     2 |     3 | medium   |
| D7  | A reorder drag can report an old sibling list against a new parent                                                                                     | packages/diagram/src/clusterReorder.ts:121 (clusterReorderOptions)                         |     2 |     2 | medium   |
| D8  | Authored side routes still consume automatic tracks                                                                                                    | packages/diagram/src/chainRoutes.ts:46 (sidesOf)                                           |     2 |     2 | medium   |
| D9  | Pressing the visible member in an overlap can drag a different sibling                                                                                 | packages/diagram/src/clusterReorder.ts:52 (clusterReorderSlots)                            |     2 |     1 | medium   |
| D10 | Side tracks for edges sharing a port are ordered by edge declaration, so they can cross                                                                | packages/diagram/src/chainRoutes.ts:80 (turning)                                           |     3 |     1 | medium   |
| D11 | Reorder accepts an excluded container title as a keyboard operand                                                                                      | packages/diagram/src/clusterReorder.ts:72 (stepPlan)                                       |     3 |     2 | low      |
| D12 | A branch in a skipped chain column remains inside the cluster box                                                                                      | packages/diagram/src/chainClusters.ts:110 (clearColumns)                                   |     3 |     2 | medium   |
