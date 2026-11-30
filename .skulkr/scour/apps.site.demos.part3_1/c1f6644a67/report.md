# apps.site.demos.part3_1: saturation

Repeated blind reviews of the area `apps.site.demos.part3_1` (24 files, 1699 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.50). The next defect should cost about $4.32. `skulkr scour report apps.site.demos.part3_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.01 |    $1.01 |     1.7 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |   100.0% | $1.04 |    $0.68 |     2.5 |
|   3 | claude |        0 |   0 |        3 |   3 |   0 |        5.0 |    2.0 |   100.0% | $0.53 |    $0.86 |     1.5 |
|   4 | claude |        0 |   0 |        3 |   3 |   0 |        5.3 |    2.3 |   100.0% | $0.96 |    $1.18 |     2.9 |
|   5 | claude |        1 |   1 |        4 |   4 |   0 |        8.8 |    4.8 |   100.0% | $0.72 |    $1.06 |     1.5 |
|   6 | claude |        2 |   0 |        4 |   2 |   2 |        4.8 |    0.8 |    23.8% | $1.62 |    $1.47 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |         6 |        4 |        4.8 |    0.8 |    23.8% |       – |
| all sources | Chao2     |         7 |        4 |        4.9 |    0.9 |    25.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                        | where                                                             | first | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|-------:|----------|
| D1  | LoupeDemo's mode and scale controls drift from the lens, and toggling "edit through the lens" undoes the lens's own zoom/mode | apps/site/demos/LoupeDemo.tsx:132 (Demo, createLoupe effect)      |     1 |      2 | medium   |
| D2  | A horizontal-only wheel over the loupe-model stage shrinks the loupe factor                                                   | apps/site/demos/LoupeModelDemo.tsx:95 (LoupeStage, onWheel)       |     2 |      2 | medium   |
| D3  | Foreign WebGL view never recovers from a lost context                                                                         | apps/site/demos/LabLoupeDemo.tsx:173 (ForeignGl, GL setup effect) |     2 |      1 | low      |
| D4  | LayoutDemo's pose ledger walks only one level below the roots, so a tile in a nested container drops out of it                | apps/site/demos/LayoutDemo.tsx:59 (LayoutDemo, rows)              |     5 |      1 | low      |
