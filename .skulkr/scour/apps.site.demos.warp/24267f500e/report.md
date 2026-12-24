# apps.site.demos.warp: saturation

Repeated blind reviews of the area `apps.site.demos.warp` (11 files, 849 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.33. `skulkr scour report apps.site.demos.warp` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.21 |        – |     0.1 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.35 |     0.1 |
|   3 | codex  |        1 |   1 |        2 |   2 |   0 |        2.7 |    0.7 |    50.0% | $0.14 |    $0.24 |     0.1 |
|   4 | codex  |        0 |   0 |        2 |   2 |   0 |        2.8 |    0.8 |    60.0% | $0.00 |    $0.24 |     0.0 |
|   5 | codex  |        5 |   5 |        7 |   7 |   0 |       23.8 |   16.8 |    92.3% | $0.30 |    $0.11 |     1.1 |
|   6 | codex  |        5 |   1 |        8 |   4 |   4 |        9.7 |    1.7 |    23.8% | $0.30 |    $0.13 |     1.1 |
|   7 | codex  |        5 |   2 |       10 |   5 |   3 |       13.6 |    3.6 |    24.5% | $0.32 |    $0.14 |     1.2 |
|   8 | codex  |        5 |   0 |       10 |   5 |   0 |       18.8 |    8.8 |    21.2% | $0.32 |    $0.17 |     1.2 |
|   9 | codex  |        5 |   0 |       10 |   4 |   1 |       12.7 |    2.7 |    13.4% | $0.34 |    $0.21 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        8 |        8.4 |    0.4 |     6.2% |       – |
| all sources | Chao2     |        10 |       10 |        9.0 |    2.7 |    13.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                                           | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Canceling a zoom slider drag leaves the canvas at the last previewed scale instead of restoring the starting scale                | apps/site/demos/PerAxisZoomDemo.tsx:31                                          |     2 |     1 | low      |
| D2  | Lightness range endpoints can both pass the fixed chroma peak at 0.65, so the plotted ramp and the clamped swatch chroma disagree | apps/site/demos/PerceptualColorSlidersDemo.tsx:193                              |     3 |     1 | –        |
| D3  | The PDF page divider moves to the wrong world coordinate in RTL                                                                   | apps/site/demos/PdfDemo.module.css:9 (.stage::after)                            |     5 |     1 | low      |
| D4  | The diagram plots a vertical chroma segment when the peak reaches a lightness endpoint                                            | apps/site/demos/PerceptualColorSlidersDemo.tsx:202 (PerceptualColorSlidersDemo) |     5 |     4 | medium   |
| D5  | The axis sliders cannot represent zoom values produced by the canvas                                                              | apps/site/demos/PerAxisZoomDemo.tsx:28 (AxisScale)                              |     5 |     5 | medium   |
| D6  | Mesh Off leaves foldover annotations on the solver canvas                                                                         | apps/site/demos/PinWarpSolverLabDemo.tsx:66 (SolverTrial)                       |     5 |     5 | medium   |
| D7  | The PDF preview and exported page extents diverge after resizing                                                                  | apps/site/demos/PdfDemo.tsx:59 (PdfDemo)                                        |     5 |     4 | medium   |
| D8  | The hue slider's gradient keeps previewing the initial peak chroma after the peak chroma changes                                  | apps/site/demos/PerceptualColorSlidersDemo.tsx:246 (PerceptualColorSlidersDemo) |     6 |     4 | medium   |
| D9  | The PDF page divider stays fixed on screen when the canvas view moves, so it no longer marks the page boundary                    | apps/site/demos/PdfDemo.module.css:13 (stage::after)                            |     7 |     1 | low      |
| D10 | Moving the lightness range past the peak makes the plotted chroma peak disagree with the swatches                                 | apps/site/demos/PerceptualColorSlidersDemo.tsx:202 (PerceptualColorSlidersDemo) |     7 |     2 | medium   |
