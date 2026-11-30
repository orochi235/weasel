# apps.site.demos.part3_2: saturation

Repeated blind reviews of the area `apps.site.demos.part3_2` (24 files, 1669 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.80). The next defect should cost about $3.73. `skulkr scour report apps.site.demos.part3_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.13 |    $0.38 |     1.9 |
|   2 | claude |        2 |   0 |        3 |   1 |   2 |        3.1 |    0.1 |     4.0% | $0.75 |    $0.63 |     1.8 |
|   3 | claude |        0 |   0 |        3 |   1 |   2 |        3.2 |    0.2 |     6.7% | $0.53 |    $0.80 |     1.5 |
|   4 | claude |        3 |   1 |        4 |   1 |   1 |        4.0 |    0.0 |     6.7% | $1.45 |    $0.97 |     3.3 |
|   5 | claude |        4 |   2 |        6 |   3 |   0 |        8.4 |    2.4 |    21.4% | $0.81 |    $0.78 |     1.9 |
|   6 | claude |        4 |   1 |        7 |   4 |   0 |       12.0 |    5.0 |    22.2% | $1.25 |    $0.85 |     3.1 |
|   7 | claude |        2 |   1 |        8 |   5 |   0 |       16.6 |    8.6 |    25.0% | $0.65 |    $0.82 |     1.5 |
|   8 | claude |        3 |   0 |        8 |   2 |   3 |        8.6 |    0.6 |     6.1% | $0.69 |    $0.91 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         8 |        8 |        8.6 |    0.6 |     6.1% |       – |
| all sources | Chao2     |         9 |        9 |       10.3 |    1.3 |    10.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                             | where                                                                                                                                     | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | The focus outline reads the authored pose rather than the in-progress shown pose, so it lags at the old bounds while a shape is dragged or resized | apps/site/demos/ModesDemo.tsx:102                                                                                                         |     – |      0 | low      |
| D2  | ParallaxDemo's wheel/pinch zoom clamps to 0.1–8 while its ZoomControl clamps to 0.5–3, so the two zoom inputs disagree on range                    | apps/site/demos/ParallaxDemo.tsx:191 (ParallaxDemoInner, viewport prop) and :170 (ZoomControl)                                            |     1 |      4 | medium   |
| D3  | ParallaxDemo's wheel/pinch zoom anchors at the pointer, which sinks the ground the demo says must stay on stage                                    | apps/site/demos/ParallaxDemo.tsx:160 (zoomTo comment) and :191 (viewport pan axis x)                                                      |     1 |      5 | medium   |
| D4  | PTouchLabelDemo leaves a preview-render error on the status line after later renders succeed                                                       | apps/site/demos/PTouchLabelDemo.tsx:66 (preview effect)                                                                                   |     1 |      6 | low      |
| D5  | ParallaxDemo still pans vertically by middle-drag and the hand tool, though the demo treats panning as horizontal-only                             | apps/site/demos/ParallaxDemo.tsx:183 (ParallaxDemoInner, viewport pan axis x)                                                             |     4 |      1 | low      |
| D6  | The path constraints and path direction lab demos ship without undo/redo for their config controls                                                 | apps/site/demos/PathConstraintsLabDemo.tsx:107 (constraintsInstrument), apps/site/demos/PathDirectionLabDemo.tsx:83 (directionInstrument) |     5 |      2 | low      |
| D7  | MenuDemo hovers rows without passing a pointer position, so the menu controller's diagonal submenu aiming never engages                            | apps/site/demos/MenuDemo.tsx:71 (Panels, onPointerEnter)                                                                                  |     5 |      2 | medium   |
| D8  | PaintKindsDemo's "Load mesh gradient" button fails silently, showing no error when loading fails                                                   | apps/site/demos/PaintKindsDemo.tsx:47 (Button onClick → getPaintKind)                                                                     |     6 |      1 | low      |
| D9  | PaintKindsDemo hand-rolls commandFill and emits a fill whose paint is undefined                                                                    | apps/site/demos/PaintKindsDemo.tsx:20 (swatches)                                                                                          |     7 |      2 | low      |
