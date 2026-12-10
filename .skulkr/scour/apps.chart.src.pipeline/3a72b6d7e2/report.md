# apps.chart.src.pipeline: saturation

Repeated blind reviews of the area `apps.chart.src.pipeline` (10 files, 768 lines) at the frozen commit
`3a72b6d7e2`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.75. `skulkr scour report apps.chart.src.pipeline` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.78 |        – |     1.7 |
|   2 | claude |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.43 |    $1.20 |     1.6 |
|   3 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.62 |    $1.82 |     2.2 |
|   4 | claude |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.66 |    $2.48 |     1.9 |
|   5 | claude |        0 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.67 |    $3.15 |     2.5 |
|   6 | codex  |        1 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    23.8% | $0.22 |    $1.69 |     0.2 |
|   7 | codex  |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    42.9% | $0.22 |    $1.20 |     0.2 |
|   8 | codex  |        1 |   0 |        3 |   1 |   2 |        3.2 |    0.2 |    12.7% | $0.14 |    $1.24 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| codex          | Chao2     |         3 |        2 |        2.0 |    0.0 |    16.7% |       – |
| all sources    | Chao2     |         8 |        3 |        8.0 |    2.0 |    40.0% |       – |
| claude × codex | Chapman   |         – |        3 |        5.0 |    2.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                        | where                                                                    | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Play stays disabled when a mixed pipeline's audio fails to start while its image half plays                                                   | apps/chart/src/pipeline/pipelineRun.ts:77 (usePipelineRun, Play command) |     2 |      2 |     0 | low      |
| D2  | Add Page and Delete Page commit an active live parameter preview with the page change, so cancel can no longer restore the original parameter | apps/chart/src/pipeline/pipelinePages.ts:20                              |     6 |      0 |     1 | low      |
| D3  | A pending Open that resolves after New replaces the new pipeline with the earlier file and resets the selection                               | apps/chart/src/pipeline/pipelineCommands.ts:41 (Open/New commands)       |     7 |      0 |     2 | –        |
