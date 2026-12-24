# apps.site.demos.prefs: saturation

Repeated blind reviews of the area `apps.site.demos.prefs` (16 files, 810 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.73). The next defect should cost about $0.32. `skulkr scour report apps.site.demos.prefs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.13 |        – |     0.1 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.27 |     0.1 |
|   3 | codex  |        1 |   0 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.13 |    $0.20 |     0.1 |
|   4 | codex  |        0 |   0 |        2 |   2 |   0 |        2.8 |    0.8 |    60.0% | $0.00 |    $0.20 |     0.0 |
|   5 | codex  |        3 |   3 |        5 |   5 |   0 |       13.0 |    8.0 |    88.9% | $0.33 |    $0.15 |     1.2 |
|   6 | codex  |        4 |   2 |        7 |   5 |   2 |       12.2 |    5.2 |    47.9% | $0.34 |    $0.15 |     1.3 |
|   7 | codex  |        3 |   0 |        7 |   4 |   1 |        9.6 |    2.6 |    30.8% | $0.28 |    $0.19 |     1.0 |
|   8 | codex  |        3 |   0 |        7 |   3 |   2 |        9.0 |    2.0 |    16.8% | $0.32 |    $0.24 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        5 |        5.2 |    0.2 |     3.3% |       – |
| all sources | Chao2     |         9 |        7 |        8.0 |    0.6 |     9.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | A plot sample load failure (async rejection or synchronous throw from the Mermaid reader) is unhandled and leaves the selected stage blank with no error state | apps/site/demos/PlotKindsDemo.tsx:28                      |     3 |     1 | low      |
| D2  | Quadtree overlay skips drawing leaf-cell rectangles, so the finest-level partition boundaries are invisible                                                    | apps/site/demos/QuadtreeDemo.tsx:76 (draw walk)           |     2 |     1 | low      |
| D3  | Chart-kind switcher leaves the plot at its original size when the stage is resized                                                                             | apps/site/demos/PlotKindsDemo.tsx:50 (PlotKindsDemo)      |     5 |     4 | medium   |
| D4  | Sales chart leaves the plot at its original size when the stage is resized                                                                                     | apps/site/demos/PlotXyChartDemo.tsx:25 (PlotXyChartDemo)  |     5 |     4 | medium   |
| D5  | Quadtree subdivisions ignore rectangle rotation                                                                                                                | apps/site/demos/QuadtreeDemo.tsx:65 (createQuadtreeLayer) |     5 |     2 | medium   |
| D6  | Undoing a canvas edit can discard a later data-panel edit                                                                                                      | apps/site/demos/PlotKindsDemo.tsx:54 (PlotKindsDemo)      |     6 |     1 | medium   |
| D7  | Switching chart kinds clears the undo history for retained edits                                                                                               | apps/site/demos/PlotKindsDemo.tsx:49 (PlotKindsDemo)      |     6 |     2 | medium   |
