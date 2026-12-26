# apps.chart: saturation

Repeated blind reviews of the area `apps.chart` (3 files, 69 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.18. `skulkr scour report apps.chart` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.16 |        – |     0.1 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.31 |        – |     0.5 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.24 |        – |     0.9 |
|   4 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.26 |        – |     0.9 |
|   5 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.14 |        – |     0.6 |
|   6 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   7 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.20 |        – |     0.1 |
|   8 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.08 |        – |     0.4 |
|   9 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.11 |        – |     0.5 |
|  10 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.08 |        – |     0.4 |
|  11 | codex  |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.14 |        – |     1.0 |
|  12 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.13 |    $2.05 |     1.1 |
|  13 | codex  |        1 |   1 |        2 |   2 |   0 |        2.9 |    0.9 |    85.7% | $0.26 |    $1.16 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         9 |        2 |        2.9 |    0.9 |    80.0% |       – |
| claude         | Chao2     |         4 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |        13 |        2 |       13.0 |    0.9 |    85.7% |       – |
| codex × claude | Chapman   |         – |        2 |        2.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                              | where                                                | first | codex | claude | severity |
|-----|---------------------------------------------------------------------|------------------------------------------------------|------:|------:|-------:|----------|
| D1  | The Snap to Shapes guide loses two dash gaps at the box outlines    | apps/chart/icons/actions.mjs:13 (ACTIONS.snapShapes) |    12 |     1 |      0 | low      |
| D2  | A second chart dev server shares the first server's optimizer cache | apps/chart/vite.config.ts:22 (defineConfig)          |    13 |     1 |      0 | low      |
