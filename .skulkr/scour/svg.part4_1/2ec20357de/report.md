# svg.part4_1: saturation

Repeated blind reviews of the area `svg.part4_1` (8 files, 881 lines) at the frozen commit
`2ec20357de`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.9%). The next defect should cost about $0.25. `skulkr scour report svg.part4_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       22 |  22 |       22 |  22 |   0 |          – |      – |        – | $0.65 |    $0.03 |     4.5 |
|   2 | codex  |       19 |   5 |       27 |  13 |  14 |       30.0 |    3.0 |    10.1% | $0.68 |    $0.05 |     3.7 |
|   3 | codex  |       25 |   4 |       31 |   8 |  11 |       32.9 |    1.9 |     5.1% | $0.70 |    $0.07 |     4.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       31 |       33.6 |    2.6 |     8.9% |       – |
| all sources | Chao2     |         9 |       31 |        3.0 |    2.6 |     8.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                                              | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Transform animation commits overwrite edits made after binding.                                            | packages/svg/src/smilTransforms.ts:156 (createTransformTargets)                                    |     1 |     3 | medium   |
| D2  | Geometry commits overwrite the translation a transform target already committed, losing it                 | packages/svg/src/smilGeometry.ts:123 (createGeometryTargets)                                       |     1 |     1 | medium   |
| D3  | Interpolating arc flags produces fractional flag values, writing invalid path data                         | packages/svg/src/smilPathData.ts:34 (lerpPathData)                                                 |     1 |     3 | medium   |
| D4  | Compact arc flags (e.g. '11') are parsed as one number, miscounting path parts                             | packages/svg/src/smilPathData.ts:16 (pathPartsOf)                                                  |     1 |     3 | medium   |
| D5  | Dash arrays of different lengths are not normalized to a common shape before interpolation                 | packages/svg/src/smilPaints.ts:64 (dashLens)                                                       |     1 |     3 | medium   |
| D6  | A partial pass drops the easing curve of its final segment                                                 | packages/svg/src/smilLayout.ts:41 (laidOut)                                                        |     1 |     3 | medium   |
| D7  | Color animation applies the original color's alpha to every sample instead of the sample's own             | packages/svg/src/smilPaints.ts:34 (colorLens)                                                      |     1 |     3 | medium   |
| D8  | Animating color from no stroke drops the authored stroke width/metrics                                     | packages/svg/src/smilPaints.ts:32 (colorLens)                                                      |     1 |     2 | medium   |
| D9  | Geometry target with a shorter points baseline drops vertices added by the animation                       | packages/svg/src/smilGeometry.ts:112 (createGeometryTargets)                                       |     1 |     2 | medium   |
| D10 | A replace transform cannot recover a group whose scale is zero                                             | packages/svg/src/smilTransforms.ts:99 (changeOf)                                                   |     1 |     3 | medium   |
| D11 | Recovering from a singular transform loses the shape's even-odd fill rule                                  | packages/svg/src/smilShapes.ts:59 (noteTransform)                                                  |     1 |     2 | medium   |
| D12 | An indefinite syncbase end yields a track that starts at infinity                                          | packages/svg/src/smilTime.ts:81 (resolve)                                                          |     1 |     3 | medium   |
| D13 | Resolving a timing cycle can permanently drop an animation that has a usable syncbase                      | packages/svg/src/smilTime.ts:103 (intervalOf)                                                      |     1 |     3 | medium   |
| D14 | Geometry commits shift the pivot of a static SVG rotation                                                  | packages/svg/src/smilGeometry.ts:123 (createGeometryTargets)                                       |     1 |     3 | medium   |
| D15 | Animated dash lengths are scaled on strokes marked non-scaling                                             | packages/svg/src/smilPaints.ts:70 (dashLens), packages/svg/src/smilPaints.ts:53 (strokeNumberLens) |     1 |     3 | medium   |
| D16 | A removed animation overwrites a lower-priority animation's frozen value                                   | packages/svg/src/smilLayout.ts:49 (withRest)                                                       |     1 |     1 | medium   |
| D17 | Transform priority follows document order rather than begin time                                           | packages/svg/src/smilTransforms.ts:78 (transformUnder)                                             |     1 |     2 | medium   |
| D18 | A zero-size draft loses the scale of its import placement                                                  | packages/svg/src/smilGeometry.ts:59 (frameOf)                                                      |     1 |     2 | medium   |
| D19 | A group paint animation overrides explicit paint on a referenced shape                                     | packages/svg/src/smilShapes.ts:88 (animatedFromOf)                                                 |     1 |     1 | medium   |
| D20 | On-screen geometry sample omits the concurrent transform animation                                         | packages/svg/src/smilGeometry.ts:92 (reshow)                                                       |     1 |     3 | medium   |
| D21 | A group's clip path stays in place when the group's transform animates                                     | packages/svg/src/smilTransforms.ts:179 (createTransformTargets)                                    |     1 |     2 | medium   |
| D22 | Equivalent but differently written repeated path commands make a morph step instead of interpolate         | packages/svg/src/smilPathData.ts:20 (sameCommands)                                                 |     1 |     1 | medium   |
| D23 | Seeking backward out of a finite repeat commits the last animated sample instead of the pre-begin value    | packages/svg/src/smilLayout.ts:69 (repeated)                                                       |     2 |     2 | medium   |
| D24 | A delayed child paint animation blocks a live paint animation the child inherits from its parent           | packages/svg/src/smilShapes.ts:90 (animatedFromOf)                                                 |     2 |     2 | medium   |
| D25 | SMIL max is ignored and does not cap an animation's active duration                                        | packages/svg/src/smilTime.ts:118 (createTimes)                                                     |     2 |     2 | medium   |
| D26 | A looping morph whose commands differ from the base path keeps its sampled strings and never releases them | packages/svg/src/smilGeometry.ts:49 (pathDataAxes)                                                 |     2 |     2 | medium   |
| D27 | Path sampling rounds small but renderable coordinates to zero                                              | packages/svg/src/smilPathData.ts:28 (writePathData)                                                |     2 |     2 | low      |
| D28 | Discrete points animations whose values have different vertex counts fail during sampling                  | packages/svg/src/smilGeometry.ts:127 (createGeometryTargets)                                       |     3 |     1 | medium   |
| D29 | An animated group's paint does not reach leaves instantiated through use                                   | packages/svg/src/smilShapes.ts:85 (animatedFromOf)                                                 |     3 |     1 | medium   |
| D30 | A repeat(0) syncbase reference fires at the referenced animation's initial begin                           | packages/svg/src/smilTime.ts:82 (createTimes)                                                      |     3 |     1 | low      |
| D31 | Group stroke-length animation ignores the scale baked into unanimated descendants                          | packages/svg/src/smilShapes.ts:45 (noteShape)                                                      |     3 |     1 | medium   |
