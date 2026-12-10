# apps.site.demos_18: saturation

Repeated blind reviews of the area `apps.site.demos_18` (15 files, 1395 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.52. `skulkr scour report apps.site.demos_18` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.45 |    $1.45 |     3.0 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.65 |    $0.70 |     1.6 |
|   3 | claude |        2 |   1 |        4 |   3 |   1 |        5.0 |    1.0 |    45.0% | $0.71 |    $0.70 |     1.9 |
|   4 | claude |        2 |   1 |        5 |   4 |   0 |        9.5 |    4.5 |    46.8% | $0.53 |    $0.67 |     1.4 |
|   5 | claude |        2 |   0 |        5 |   3 |   1 |        6.2 |    1.2 |    28.6% | $0.66 |    $0.80 |     1.7 |
|   6 | claude |        3 |   0 |        5 |   1 |   2 |        5.2 |    0.2 |     4.3% | $1.10 |    $1.02 |     2.8 |
|   7 | codex  |        1 |   1 |        6 |   2 |   2 |        6.9 |    0.9 |    10.7% | $0.14 |    $0.87 |     0.1 |
|   8 | codex  |        0 |   0 |        6 |   2 |   2 |        6.9 |    0.9 |    11.1% | $0.13 |    $0.90 |     0.1 |
|   9 | codex  |        1 |   1 |        7 |   3 |   2 |        9.0 |    2.0 |    17.1% | $0.14 |    $0.79 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| all sources    | Chao2     |        10 |        7 |        9.0 |   10.0 |    58.8% |       – |
| claude × codex | Chapman   |         – |        7 |       17.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                                | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | ReadoutHud's "segments" counts NURBS flatten samples, not curve segments                                        | apps/site/demos/curveLab/ReadoutHud.tsx:39 (computeStats)            |     1 |      2 |     0 | low      |
| D2  | Flick-to-grid clamps the snap target off the grid at the right edge                                             | apps/site/demos/animation/FlickSnapPanel.tsx:20 (nearestGridCell)    |     2 |      5 |     0 | medium   |
| D3  | Closed-loop preset claims its curves close via a straight return, but nothing draws one                         | apps/site/demos/curveLab/presets.ts:49 (CURVE_PRESETS 'closed-loop') |     2 |      2 |     0 | low      |
| D4  | Closed-loop preset repeats its first anchor as its last, so two drag handles sit on the same point              | apps/site/demos/curveLab/presets.ts:52 (CURVE_PRESETS 'closed-loop') |     3 |      3 |     0 | low      |
| D5  | Curve readout's max \|κ\| and rms κ skip the curve's first point                                                | apps/site/demos/curveLab/ReadoutHud.tsx:28 (computeStats)            |     4 |      1 |     0 | low      |
| D6  | A flick's spring keeps its pre-resize target, so a block can land outside a stage that shrank mid-spring        | apps/site/demos/animation/FlickSnapPanel.tsx:145 (resize callback)   |     7 |      0 |     1 | low      |
| D7  | Dither export can combine art and a protection mask from different edits, leaving the original mark unprotected | apps/site/demos/ditherDemoExport.ts:91                               |     9 |      0 |     1 | low      |
