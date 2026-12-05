# apps.chart.src.part1_2: saturation

Repeated blind reviews of the area `apps.chart.src.part1_2` (17 files, 779 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.23, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). No new defect is expected. `skulkr scour report apps.chart.src.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.88 |        – |     1.6 |
|   2 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.35 |        – |     1.0 |
|   3 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.38 |        – |     1.2 |
|   4 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.37 |        – |     1.1 |
|   5 | claude |        0 |   0 |        0 |   0 |   0 |        0.0 |    0.0 |     0.0% | $0.54 |        – |     1.8 |
|   6 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.22 |    $2.73 |     0.1 |
|   7 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.21 |    $2.94 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        2 |        2.0 |    0.0 |    16.7% |       – |
| claude         | Chao2     |         9 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |        12 |        2 |        7.0 |    0.0 |     0.0% |       – |
| claude × codex | Chapman   |         – |        1 |        1.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                 | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------|------:|-------:|------:|----------|
| D1  | File Open fails on a saved document containing a locked group with children because replacement adds the locked group first and the add path refuses children under it | apps/chart/src/chartPersistence.ts:75 |     – |      0 |     0 | medium   |
| D2  | Overlapping imports race: a slower earlier import replaces the chart after a newer one has finished, so the last file chosen is not the one left open                  | apps/chart/src/importExport.tsx:30    |     6 |      0 |     2 | low      |
