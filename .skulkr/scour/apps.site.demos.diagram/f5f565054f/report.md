# apps.site.demos.diagram: saturation

Repeated blind reviews of the area `apps.site.demos.diagram` (28 files, 2270 lines) at the frozen commit
`f5f565054f`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.50. `skulkr scour report apps.site.demos.diagram` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.98 |    $0.98 |     1.9 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.91 |    $0.63 |     2.4 |
|   3 | claude |        0 |   0 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.54 |    $0.81 |     2.2 |
|   4 | claude |        0 |   0 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $0.78 |    $1.07 |     2.8 |
|   5 | claude |        0 |   0 |        3 |   3 |   0 |        5.4 |    2.4 |    80.0% | $1.06 |    $1.42 |     3.9 |
|   6 | claude |        2 |   2 |        5 |   4 |   1 |        7.5 |    2.5 |    60.6% | $0.67 |    $0.99 |     3.5 |
|   7 | claude |        1 |   1 |        6 |   5 |   1 |       10.3 |    4.3 |    67.0% | $1.04 |    $1.00 |     3.1 |
|   8 | claude |        1 |   1 |        7 |   6 |   1 |       13.6 |    6.6 |    71.6% | $0.89 |    $0.98 |     2.8 |
|   9 | claude |        1 |   0 |        7 |   5 |   2 |       12.6 |    5.6 |    50.5% | $0.58 |    $1.07 |     1.6 |
|  10 | claude |        2 |   1 |        8 |   5 |   3 |       11.8 |    3.8 |    40.1% | $0.95 |    $1.05 |     2.8 |
|  11 | claude |        2 |   1 |        9 |   5 |   4 |       11.8 |    2.8 |    33.2% | $0.86 |    $1.03 |     2.6 |
|  12 | codex  |        0 |   0 |        9 |   5 |   4 |       11.9 |    2.9 |    33.6% | $0.21 |    $1.05 |     0.1 |
|  13 | codex  |        1 |   0 |        9 |   5 |   3 |       12.8 |    3.8 |    32.5% | $0.14 |    $1.07 |     0.2 |
|  14 | codex  |        1 |   1 |       10 |   6 |   3 |       15.6 |    5.6 |    37.1% | $0.14 |    $0.98 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |        11 |        9 |       11.8 |    2.8 |    33.2% |       – |
| codex          | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| all sources    | Chao2     |        14 |       10 |       14.0 |    5.6 |    37.1% |       – |
| claude × codex | Chapman   |         – |       10 |       14.0 |    4.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                      | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | DebugOverlayDemo's snapshot leaves a rasterize failure as an unhandled rejection                                                           | apps/site/demos/DebugOverlayDemo.tsx:83 (snapshot)                                                         |     1 |      2 |     1 | low      |
| D2  | Snapshot hard-codes the canvas background it composites over, duplicating .ckd-canvas's CSS                                                | apps/site/demos/DebugOverlayDemo.tsx:72 (snapshotArgs)                                                     |     2 |      1 |     0 | low      |
| D3  | Each refusal rule is stated twice, once for palette drops and once for reparenting                                                         | apps/site/demos/DiagramDropDemo.tsx:61 (canReparent), apps/site/demos/DiagramDropDemo.tsx:70 (canDropItem) |     2 |      2 |     0 | low      |
| D4  | A node id is minted inside a state updater, so under StrictMode's double-invoked updaters ids get skipped                                  | apps/site/demos/DiagramDropDemo.tsx:77 (onDropItem)                                                        |     6 |      1 |     0 | low      |
| D5  | The demo tells a note apart in two different ways instead of one shared test                                                               | apps/site/demos/DiagramDropDemo.tsx:68 (canDropItem)                                                       |     6 |      1 |     0 | low      |
| D6  | The honk button is placed in world coordinates against .stage, ignoring the canvas's 1px border, so it sits offset from its target         | apps/site/demos/CompoundPathsDemo.tsx:254 (HonkButton)                                                     |     7 |      1 |     0 | low      |
| D7  | CurvatureCombLabDemo rebuilds its feature list on every comb slider tick, though the comb preset reads its options each frame              | apps/site/demos/CurvatureCombLabDemo.tsx:36 (CombTrial)                                                    |     8 |      2 |     0 | low      |
| D8  | CompoundPathsDemo names and draws a trademarked mascot on the public site                                                                  | apps/site/demos/CompoundPathsDemo.tsx:68 (hamburglar), 128 (INITIAL), 214 (story)                          |    10 |      2 |     0 | medium   |
| D9  | The duck path keeps the default nonzero fill rule, so its eye fills solid instead of punching out                                          | apps/site/demos/CompoundPathsDemo.tsx:36 (duck)                                                            |    11 |      1 |     0 | low      |
| D10 | Snapshot pairs overlay flags captured before the warmup await with view/size/debug records read after it, so the image can mix two moments | apps/site/demos/DebugOverlayDemo.tsx:66, :81 (snapshot)                                                    |    14 |      0 |     1 | –        |
