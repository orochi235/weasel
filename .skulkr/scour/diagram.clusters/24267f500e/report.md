# diagram.clusters: saturation

Repeated blind reviews of the area `diagram.clusters` (8 files, 1301 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.70). `skulkr scour report diagram.clusters` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |         9 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        11 |        2 |        1.0 |    0.9 |    83.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                 | where                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Migration replaces an existing `cluster` value with the legacy `group` value when both are present, losing the current cluster and its layout settings | packages/diagram/src/clusterUpgrade.ts:23                                                  |     1 |     1 | –        |
| D2  | Layered and tree layouts reserve no room for a cluster's minWidth when ranks run along x, so a titled cluster's box overlaps the next rank             | packages/diagram/src/cluster.ts:95 (rankGaps), packages/diagram/src/cluster.ts:340 (widen) |     – |     0 | medium   |
