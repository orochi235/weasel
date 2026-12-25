# apps.site.demos_18: saturation

Repeated blind reviews of the area `apps.site.demos_18` (15 files, 1395 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report apps.site.demos_18` rewrites this file from the ledger.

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
|  10 | codex  |        6 |   6 |       13 |   9 |   2 |       31.2 |   18.2 |    40.8% | $0.46 |    $0.46 |     2.1 |
|  11 | codex  |        6 |   2 |       15 |   7 |   6 |       18.7 |    3.7 |    22.1% | $0.36 |    $0.42 |     1.4 |
|  12 | codex  |        6 |   3 |       18 |   9 |   5 |       25.4 |    7.4 |    24.8% | $0.38 |    $0.37 |     1.6 |
|  13 | codex  |        6 |   2 |       20 |  10 |   5 |       29.2 |    9.2 |    23.7% | $0.42 |    $0.36 |     1.7 |
|  14 | codex  |        8 |   1 |       21 |   9 |   5 |       28.5 |    7.5 |    17.6% | $0.52 |    $0.36 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       14 |       18.8 |    4.8 |    15.0% |       – |
| all sources    | Chao2     |        15 |       21 |       14.0 |   80.0 |    79.2% |       – |
| claude × codex | Chapman   |         – |       21 |      101.0 |   80.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                          | where                                                                                                              | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | ReadoutHud's "segments" counts NURBS flatten samples, not curve segments                                        | apps/site/demos/curveLab/ReadoutHud.tsx:39 (computeStats)                                                          |     1 |      2 |     0 | low      |
| D2  | Flick-to-grid clamps the snap target off the grid at the right edge                                             | apps/site/demos/animation/FlickSnapPanel.tsx:20 (nearestGridCell)                                                  |     2 |      5 |     0 | medium   |
| D3  | Closed-loop preset claims its curves close via a straight return, but nothing draws one                         | apps/site/demos/curveLab/presets.ts:49 (CURVE_PRESETS 'closed-loop')                                               |     2 |      2 |     0 | low      |
| D4  | Closed-loop preset repeats its first anchor as its last, so two drag handles sit on the same point              | apps/site/demos/curveLab/presets.ts:52 (CURVE_PRESETS 'closed-loop')                                               |     3 |      3 |     0 | low      |
| D5  | Curve readout's max \|κ\| and rms κ skip the curve's first point                                                | apps/site/demos/curveLab/ReadoutHud.tsx:28 (computeStats)                                                          |     4 |      1 |     0 | low      |
| D6  | A flick's spring keeps its pre-resize target, so a block can land outside a stage that shrank mid-spring        | apps/site/demos/animation/FlickSnapPanel.tsx:145 (resize callback)                                                 |     7 |      0 |     1 | low      |
| D7  | Dither export can combine art and a protection mask from different edits, leaving the original mark unprotected | apps/site/demos/ditherDemoExport.ts:91                                                                             |     9 |      0 |     1 | low      |
| D8  | Flick retarget timers are not cleared on landing or teardown, so they can still fire afterwards                 | apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)                                                     |    10 |      0 |     3 | low      |
| D9  | Curve Lab leaves anchor drag targets active while they are invisible                                            | apps/site/demos/curveLab/RepresentationPanel.tsx:135 (RepresentationPanel)                                         |    10 |      0 |     1 | medium   |
| D10 | NURBS readout counts control polygon edges as curve segments                                                    | apps/site/demos/curveLab/ReadoutHud.tsx:43 (computeStats)                                                          |    10 |      0 |     5 | low      |
| D11 | The Smooth S-curve preset opens as an arch rather than an S-curve                                               | apps/site/demos/curveLab/presets.ts:13 (CURVE_PRESETS)                                                             |    10 |      0 |     2 | low      |
| D12 | Ripple falloff passes negative bases to shader pow, whose result is undefined                                   | apps/site/demos/customShaderPrograms.ts:39 (RIPPLE_FRAG), apps/site/demos/customShaderPrograms.ts:97 (RIPPLE_WGSL) |    10 |      0 |     5 | medium   |
| D13 | Oscillator preview places the current-value dot at the wrong time coordinate                                    | apps/site/demos/effectChartPictures.ts:49 (oscillator)                                                             |    10 |      0 |     2 | low      |
| D14 | Coinciding endpoints permanently couple an open curve's anchors                                                 | apps/site/demos/curveLab/curveScene.ts:56 (closesOnSeam)                                                           |    11 |      0 |     4 | medium   |
| D15 | Shrinking the flick stage can strand the block off-canvas                                                       | apps/site/demos/animation/FlickSnapPanel.tsx:153 (FlickSnapPanel)                                                  |    11 |      0 |     2 | medium   |
| D16 | A flick loses its original snap destination after a temporary resize                                            | apps/site/demos/animation/FlickSnapPanel.tsx:108 (flickToGrid)                                                     |    12 |      0 |     1 | low      |
| D17 | The flick switches to its spring while animations are paused                                                    | apps/site/demos/animation/FlickSnapPanel.tsx:112 (flickToGrid)                                                     |    12 |      0 |     3 | medium   |
| D18 | Changing printer resolution thickens the one-dot rule                                                           | apps/site/demos/ditherDemoScene.ts:156 (DOT_RULE.stored)                                                           |    12 |      0 |     1 | low      |
| D19 | The viewport hint gives Mac-only zoom shortcuts on every platform                                               | apps/site/demos/ViewportDemo.tsx:92 (ViewportDemo)                                                                 |    13 |      0 |     1 | low      |
| D20 | Screen-grid mask mode uses different protection in preview and export                                           | apps/site/demos/ditherDemoExport.ts:105 (exportPage)                                                               |    13 |      0 |     1 | medium   |
| D21 | Crisp layer export can print dots in the barcode's quiet zone                                                   | apps/site/demos/ditherDemoExport.ts:97 (exportPage)                                                                |    14 |      0 |     1 | medium   |
