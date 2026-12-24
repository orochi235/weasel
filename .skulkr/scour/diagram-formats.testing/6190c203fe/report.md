# diagram-formats.testing: saturation

Repeated blind reviews of the area `diagram-formats.testing` (10 files, 856 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report diagram-formats.testing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.33 |    $0.07 |     1.0 |
|   2 | codex  |        6 |   3 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.38 |    $0.09 |     1.3 |
|   3 | codex  |        5 |   1 |        9 |   5 |   1 |       12.3 |    3.3 |    26.0% | $0.27 |    $0.11 |     0.9 |
|   4 | codex  |        5 |   1 |       10 |   5 |   2 |       14.7 |    4.7 |    18.8% | $0.35 |    $0.13 |     1.2 |
|   5 | codex  |        6 |   0 |       10 |   4 |   1 |       12.4 |    2.4 |    13.2% | $0.30 |    $0.16 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       10 |       12.5 |    2.5 |    13.5% |       – |
| all sources | Chao2     |         6 |       10 |        5.0 |    2.5 |    13.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | sortedPage sorts with localeCompare, which ties distinct ids, so the comparison can fail spuriously | packages/diagram-formats/src/testing/samePage.ts:5 (byId)                    |     – |     0 | low      |
| D2  | Graph sweeps discard the data supplied by the fitted page                                           | packages/diagram-formats/src/testing/sweepGraph.ts:46 (sweepGraph)           |     1 |     5 | medium   |
| D3  | The round-trip sample iterator skips chart and sequence page fields                                 | packages/diagram-formats/src/testing/sweepData.ts:79 (sampledPages)          |     1 |     5 | medium   |
| D4  | The graph page data probe skips the format's surrounding graph setup                                | packages/diagram-formats/src/testing/sweepGraph.ts:58 (sweepGraph)           |     1 |     5 | medium   |
| D5  | Authored fixtures omit the theme settings applied by the stencil tool                               | packages/diagram-formats/src/testing/authoredScene.ts:46 (authoredScene)     |     1 |     1 | medium   |
| D6  | Unidentified parallel edges sort differently with different property insertion order                | packages/diagram-formats/src/testing/samePage.ts:9 (byId)                    |     1 |     3 | low      |
| D7  | Warning-only changes on defaults produce duplicate faults                                           | packages/diagram-formats/src/testing/sweepData.ts:41 (sweep)                 |     2 |     1 | low      |
| D8  | Region color sweep never tries clearing a container's inherited dash                                | packages/diagram-formats/src/testing/sweepGraph.ts:35 (REGION_COLOR_SAMPLES) |     2 |     3 | medium   |
| D9  | Kanban page comparison erases card order within columns                                             | packages/diagram-formats/src/testing/samePage.ts:19 (sortedPage)             |     2 |     1 | medium   |
| D10 | The sequence sweep only exercises async on a head that cannot represent it                          | packages/diagram-formats/src/testing/sequenceSamples.ts:57 (STEP_SAMPLES)    |     3 |     1 | low      |
| D11 | The page export fixture stores its text row in the wrong frame                                      | packages/diagram-formats/src/testing/pageScene.ts:42 (pageScene)             |     4 |     2 | low      |
