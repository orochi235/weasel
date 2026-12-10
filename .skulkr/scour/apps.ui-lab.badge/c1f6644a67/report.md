# apps.ui-lab.badge: saturation

Repeated blind reviews of the area `apps.ui-lab.badge` (15 files, 1136 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.55. `skulkr scour report apps.ui-lab.badge` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.64 |    $0.55 |     3.5 |
|   2 | claude |        2 |   2 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.79 |    $0.40 |     1.9 |
|   3 | claude |        2 |   1 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $0.92 |    $0.48 |     2.3 |
|   4 | claude |        2 |   2 |        9 |   7 |   2 |       18.2 |    9.2 |    53.5% | $0.85 |    $0.47 |     2.1 |
|   5 | claude |        3 |   2 |       11 |   8 |   3 |       19.5 |    8.5 |    48.1% | $1.36 |    $0.50 |     3.7 |
|   6 | claude |        1 |   0 |       11 |   7 |   4 |       16.1 |    5.1 |    38.0% | $0.66 |    $0.56 |     1.6 |
|   7 | claude |        2 |   1 |       12 |   7 |   3 |       19.0 |    7.0 |    32.2% | $0.65 |    $0.57 |     1.7 |
|   8 | claude |        3 |   2 |       14 |   8 |   4 |       21.0 |    7.0 |    31.8% | $0.67 |    $0.54 |     1.6 |
|   9 | claude |        3 |   0 |       14 |   6 |   6 |       16.7 |    2.7 |    18.5% | $1.33 |    $0.63 |     3.3 |
|  10 | codex  |        0 |   0 |       14 |   6 |   6 |       16.7 |    2.7 |    18.9% | $0.00 |    $0.63 |     0.0 |
|  11 | codex  |        1 |   1 |       15 |   7 |   6 |       18.7 |    3.7 |    22.1% | $0.14 |    $0.60 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| claude         | Chao2     |         9 |       14 |       16.7 |    2.7 |    18.5% |       – |
| all sources    | Chao2     |        12 |       15 |       11.0 |   14.0 |    48.3% |       – |
| claude × codex | Chapman   |         – |       15 |       29.0 |   14.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                                                                                                                  | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Wheel carry keyed by anchor index survives anchor removal, so the anchor that takes the index inherits a partial notch and changes weight early                          | apps/ui-lab/src/badge/compose/splineActions.ts:157                                                                                                     |     2 |      4 |     0 | low      |
| D2  | The valleyR sweep's top cell is labeled 45 but drawn at 42, so it shows the same curve as the cell before it                                                             | apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:34 (SWEEPS)                                                                                        |     1 |      1 |     0 | low      |
| D3  | Alt-click with no room to insert still writes the curve, and the editor claims the click                                                                                 | apps/ui-lab/src/badge/compose/splineActions.ts:110 (insert.run)                                                                                        |     1 |      1 |     0 | low      |
| D4  | The octants page's rotation and samples controls change nothing it draws                                                                                                 | apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:12 (config)                                                                                        |     1 |      2 |     0 | low      |
| D5  | Shift-drag locks the anchor to a normal through the nearest curve sample instead of through the anchor, so on the B-spline base the dot jumps sideways on the first move | apps/ui-lab/src/badge/compose/splineActions.ts:78 (splineEditorActions, move.start); apps/ui-lab/src/badge/compose/splineGeometry.ts:83 (normalAxisAt) |     2 |      2 |     0 | medium   |
| D6  | The wheel's leftover scroll toward a notch never expires, so a partial notch from long ago still counts toward the next weight change                                    | apps/ui-lab/src/badge/compose/splineActions.ts:144 (splineEditorActions, weigh)                                                                        |     2 |      4 |     0 | low      |
| D7  | Changing the anchor count moves the far end anchor onto a different slot, so its radius and weight jump                                                                  | apps/ui-lab/src/badge/compose/splineAnchors.ts:47 (withAnchorCount)                                                                                    |     3 |      1 |     0 | medium   |
| D8  | Pressing a spline dot without moving it commits the unchanged anchor, writing an empty edit                                                                              | apps/ui-lab/src/badge/compose/splineActions.ts:91 (splineEditorActions → move.onEnd)                                                                   |     4 |      2 |     0 | low      |
| D9  | The editor reads anchors in slot order while the base sorts them by s, so out-of-order slots draw two different curves                                                   | apps/ui-lab/src/badge/compose/splineAnchors.ts:32 (readAnchors)                                                                                        |     4 |      2 |     0 | low      |
| D10 | The spline editor's curve is drawn with coarse facets near the diagonal in octant mode                                                                                   | apps/ui-lab/src/badge/compose/splineGeometry.ts:44 (sampleCurve)                                                                                       |     5 |      1 |     0 | low      |
| D11 | The "Copy changed params" snippet can't be pasted where its header says it goes                                                                                          | apps/ui-lab/src/badge/shapes/shapesConfig.ts:42 (shapeParamsSnippet)                                                                                   |     5 |      1 |     0 | low      |
| D12 | A canceled anchor drag still commits the params in onEnd instead of discarding the edit                                                                                  | apps/ui-lab/src/badge/compose/splineActions.ts:95 (splineEditorActions → move.onEnd)                                                                   |     7 |      2 |     0 | low      |
| D13 | Scrolling a weight over a dot writes one undo step per wheel notch instead of one per scroll burst                                                                       | apps/ui-lab/src/badge/compose/splineActions.ts:160 (splineEditorActions, weigh.run)                                                                    |     8 |      1 |     0 | medium   |
| D14 | A Firefox mouse-wheel notch is smaller than WHEEL_NOTCH, so an anchor's weight changes only every other notch                                                            | apps/ui-lab/src/badge/compose/splineGeometry.ts:99 (WHEEL_NOTCH / wheelWeight)                                                                         |     8 |      2 |     0 | low      |
| D15 | The anchor drag commits the last move sample and ignores the release coordinates, so the anchor settles short of where the pointer was released                          | apps/ui-lab/src/badge/compose/splineActions.ts:97 (splineEditorActions → move.onEnd)                                                                   |    11 |      0 |     1 | low      |
