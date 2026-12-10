# apps.site.demos_5: saturation

Repeated blind reviews of the area `apps.site.demos_5` (23 files, 1729 lines) at the frozen commit
`810a8a0040`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.61. `skulkr scour report apps.site.demos_5` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.98 |    $0.98 |     1.7 |
|   2 | claude |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $1.28 |    $1.13 |     2.0 |
|   3 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $1.08 |    $1.67 |     2.6 |
|   4 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $1.35 |    $2.35 |     3.2 |
|   5 | claude |        2 |   1 |        3 |   2 |   0 |        3.8 |    0.8 |    19.0% | $0.89 |    $1.86 |     2.2 |
|   6 | codex  |        0 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    20.4% | $0.21 |    $1.93 |     0.1 |
|   7 | codex  |        1 |   1 |        4 |   3 |   0 |        6.6 |    2.6 |    32.1% | $0.14 |    $1.48 |     0.1 |
|   8 | codex  |        1 |   0 |        4 |   2 |   1 |        4.4 |    0.4 |    19.4% | $0.14 |    $1.52 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         8 |        4 |        8.0 |    3.0 |    42.9% |       – |
| claude × codex | Chapman   |         – |        4 |        7.0 |    3.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                            | where                                                               | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Lines3dDemo never rebuilds its line pass after a lost WebGL context, so the lines vanish for good                 | apps/site/demos/Lines3dDemo.tsx:50 (Lines3dDemo, the webgl2 effect) |     1 |      5 |     0 | medium   |
| D2  | LayeredCurveDemo's module doc says each layer's onChange keeps the seam, but the layers use onInput               | apps/site/demos/LayeredCurveDemo.tsx:15 (module doc comment)        |     2 |      1 |     0 | low      |
| D3  | LoupeDemo's "under the aim point" and "clicked" readouts go stale when "edit through the lens" rebuilds the loupe | apps/site/demos/LoupeDemo.tsx:127 (Demo, the createLoupe effect)    |     5 |      1 |     0 | low      |
| D4  | Lines3dDemo shows a blank canvas with no indication when the WebGL2 context can't be created at setup             | apps/site/demos/Lines3dDemo.tsx:75 (setup effect)                   |     7 |      0 |     2 | low      |
