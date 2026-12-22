# apps.ui-lab.src.badge_2: saturation

Repeated blind reviews of the area `apps.ui-lab.src.badge_2` (13 files, 1083 lines) at the frozen commit
`58ff868327`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report apps.ui-lab.src.badge_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.50 |    $0.10 |     1.7 |
|   2 | codex  |        7 |   5 |       10 |   8 |   2 |       18.0 |    8.0 |    44.4% | $0.48 |    $0.10 |     1.7 |
|   3 | codex  |        7 |   2 |       12 |   5 |   7 |       13.2 |    1.2 |    11.0% | $0.47 |    $0.12 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         9 |        7 |        9.4 |    2.4 |    33.7% |       – |
| codex       | Chao2     |         5 |       12 |       13.4 |    1.4 |    15.5% |       – |
| all sources | Chao2     |        14 |       19 |        3.0 |    3.8 |    26.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                 | where                                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The valleyR sweep's top cell is labeled 45 but drawn at 42, so it shows the same curve as the cell before it           | apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:34 (SWEEPS)                |     – |     0 | low      |
| D2  | The octants page's rotation and samples controls change nothing it draws                                               | apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:12 (config)                |     – |     0 | low      |
| D3  | Changing the anchor count moves the far end anchor onto a different slot, so its radius and weight jump                | apps/ui-lab/src/badge/compose/splineAnchors.ts:47 (withAnchorCount)            |     – |     0 | medium   |
| D4  | The editor reads anchors in slot order while the base sorts them by s, so out-of-order slots draw two different curves | apps/ui-lab/src/badge/compose/splineAnchors.ts:32 (readAnchors)                |     – |     0 | low      |
| D5  | The spline editor's curve is drawn with coarse facets near the diagonal in octant mode                                 | apps/ui-lab/src/badge/compose/splineGeometry.ts:44 (sampleCurve)               |     – |     0 | low      |
| D6  | The "Copy changed params" snippet can't be pasted where its header says it goes                                        | apps/ui-lab/src/badge/shapes/shapesConfig.ts:42 (shapeParamsSnippet)           |     – |     0 | low      |
| D7  | A Firefox mouse-wheel notch is smaller than WHEEL_NOTCH, so an anchor's weight changes only every other notch          | apps/ui-lab/src/badge/compose/splineGeometry.ts:99 (WHEEL_NOTCH / wheelWeight) |     – |     0 | low      |
| D8  | Growing the spline's anchor count duplicates the previous endpoint as an interior anchor                               | apps/ui-lab/src/badge/compose/splineAnchors.ts:75 (withAnchorCount)            |     1 |     2 | medium   |
| D9  | Shift-drag can freeze an interior anchor when the curve is collapsed                                                   | apps/ui-lab/src/badge/compose/splineGeometry.ts:130 (normalAxisAt)             |     1 |     2 | low      |
| D10 | Dragging an anchor past the center can increase its radius again                                                       | apps/ui-lab/src/badge/compose/splineGeometry.ts:70 (pointToPolar)              |     1 |     2 | medium   |
| D11 | Reversing a partial trackpad scroll can step the weight in the opposite direction                                      | apps/ui-lab/src/badge/compose/splineGeometry.ts:149 (wheelWeight)              |     1 |     1 | low      |
| D12 | Shape controls offer long ranges that drawing silently clamps                                                          | apps/ui-lab/src/badge/shapeParams.ts:13 (SHAPE_PARAMS)                         |     1 |     2 | low      |
| D13 | Coalesced Firefox wheel notches change anchor weight by too little                                                     | apps/ui-lab/src/badge/compose/splineGeometry.ts:145 (wheelWeight)              |     2 |     1 | low      |
| D14 | The Puffs width slider offers two steps the effect ignores                                                             | apps/ui-lab/src/badge/effectParams.ts:18 (EFFECT_PARAMS.puffs)                 |     2 |     2 | low      |
| D15 | Spacing sliders accept values that the selected radius makes ineffective                                               | apps/ui-lab/src/badge/effectParams.ts:24 (EFFECT_PARAMS)                       |     2 |     2 | low      |
| D16 | Radius sweeps also change the effective valley radius without saying so                                                | apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:42 (SWEEPS)                |     2 |     1 | low      |
| D17 | Copy changed params silently fails when clipboard access is denied                                                     | apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx:54 (Gallery)                 |     2 |     2 | low      |
| D18 | Spline snapping can violate the minimum anchor separation                                                              | apps/ui-lab/src/badge/compose/splineAnchors.ts:134 (withInsertedAnchor)        |     3 |     1 | low      |
| D19 | Shape default snippets give the same paste instructions for incompatible formats                                       | apps/ui-lab/src/badge/shapes/shapesConfig.ts:50 (shapeParamsSnippet)           |     3 |     1 | low      |
