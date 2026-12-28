# svg.geometry: saturation

Repeated blind reviews of the area `svg.geometry` (11 files, 1114 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.26. `skulkr ledger report svg.geometry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.69 |    $0.09 |     3.9 |
|   2 | codex  |       10 |   6 |       14 |  10 |   4 |       20.3 |    6.3 |    30.9% | $0.72 |    $0.10 |     4.0 |
|   3 | codex  |       11 |   2 |       16 |   7 |   5 |       19.3 |    3.3 |    14.1% | $0.66 |    $0.13 |     3.8 |
|   4 | codex  |        8 |   3 |       19 |   9 |   6 |       24.1 |    5.1 |    16.8% | $0.57 |    $0.14 |     2.8 |
|   5 | codex  |        7 |   2 |       21 |  10 |   5 |       29.0 |    8.0 |    18.2% | $0.52 |    $0.15 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         8 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |        16 |       25 |       40.8 |   15.8 |    24.2% |       – |
| all sources | Chao2     |        24 |       25 |        5.0 |   16.2 |    24.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A hidden painted-group box is restored as visible paint                                                             | packages/svg/src/groupBox.ts:33 (groupBoxParts)                            |     – |     0 | medium   |
| D2  | An edited group-box path is collapsed into the group even when it has its own opacity                               | packages/svg/src/groupBox.ts:32 (groupBoxParts)                            |     – |     0 | medium   |
| D3  | A rotated painted group loses its box rotation in a plain SVG round trip                                            | packages/svg/src/groupBox.ts:34 (groupBoxParts)                            |     – |     0 | medium   |
| D4  | A painted group's background path loses its edited geometry when collapsed into the group on import                 | packages/svg/src/groupBox.ts:29 (groupBoxParts)                            |     – |     0 | medium   |
| D5  | Absolute stroke trim distances remain in source units when geometry is scaled.                                      | packages/svg/src/metricScale.ts:50 (scaleStroke)                           |     – |     0 | medium   |
| D6  | Finite transform arguments can yield a nonfinite matrix with no warning                                             | packages/svg/src/transform.ts:113 (parseTransform)                         |     – |     0 | low      |
| D7  | Serializing a matrix rounds small scale factors to zero                                                             | packages/svg/src/transform.ts:180 (formatMatrix)                           |     – |     0 | low      |
| D8  | Scaling close to 1 can be silently dropped when a matrix is read as a pure rotation                                 | packages/svg/src/transform.ts:159 (decomposeRotation)                      |     – |     0 | low      |
| D9  | SVG import accepts and applies transform functions whose names are wrongly capitalized                              | packages/svg/src/transform.ts:102 (parseTransform)                         |     – |     0 | low      |
| D10 | Transform parsing accepts a trailing comma.                                                                         | packages/svg/src/transform.ts:37 (parseTransform)                          |     – |     0 | low      |
| D11 | The multiply helper's documentation states the transform order backwards                                            | packages/svg/src/transform.ts:12 (multiply)                                |     – |     0 | low      |
| D12 | A centered affine transform that is not a pure rotation can be treated as a rotation, so the node is placed wrongly | packages/svg/src/placeBox.ts:112 (placeNode)                               |     – |     0 | medium   |
| D13 | The text box shortcut drops near-uniform stretching, so glyphs lose a small non-uniform scale                       | packages/svg/src/placeBox.ts:42 (placeBox)                                 |     – |     0 | low      |
| D14 | A small skew can collapse a wide image to zero height                                                               | packages/svg/src/placeBox.ts:37 (placeBox)                                 |     – |     0 | medium   |
| D15 | Baking a rotation leaves the stroke nib at its original orientation.                                                | packages/svg/src/paintThroughMatrix.ts:101 (strokeThroughMatrix)           |     – |     0 | medium   |
| D16 | Baking a mirror puts asymmetric stroke widths on the wrong side.                                                    | packages/svg/src/paintThroughMatrix.ts:102 (strokeThroughMatrix)           |     – |     0 | medium   |
| D17 | Baking a reflection leaves the object-bounding-box gradient pointing in its original direction.                     | packages/svg/src/paintThroughMatrix.ts:31 (fillThroughMatrix)              |     – |     0 | medium   |
| D18 | A translated shape leaves its user-space mesh gradient behind                                                       | packages/svg/src/paintThroughMatrix.ts:71 (fillThroughMatrix)              |     – |     0 | medium   |
| D19 | A transformed nested group can erase its inherited bounds gradient                                                  | packages/svg/src/geometry/bakeTransforms.ts:29 (bake)                      |     1 |     2 | medium   |
| D20 | A moved group background snaps back to the box in stale scene metadata                                              | packages/svg/src/geometry/groupBox.ts:43 (groupBoxParts)                   |     1 |     4 | medium   |
| D21 | A small edit to a distant painted box is accepted as writer rounding                                                | packages/svg/src/geometry/writtenAlike.ts:14 (close)                       |     1 |     1 | low      |
| D22 | A skewed painted group with an inside border reimports with a separate background group                             | packages/svg/src/geometry/framedWrite.ts:43 (frameGroupXml)                |     1 |     1 | medium   |
| D23 | A skewed non-square rectangle loses the shape of its bounding-box radial gradient                                   | packages/svg/src/geometry/paintThroughMatrix.ts:87 (boundsThroughMatrix)   |     1 |     5 | medium   |
| D24 | A world-space radial gradient on skewed text is stretched by export                                                 | packages/svg/src/geometry/paintThroughMatrix.ts:102 (documentPaintThrough) |     1 |     1 | medium   |
| D25 | Baking a reflected rectangle moves the start of its dash pattern                                                    | packages/svg/src/geometry/framedPath.ts:74 (contentThrough)                |     1 |     5 | medium   |
| D26 | Baking a stretch shifts the cut of a screen-width stroke                                                            | packages/svg/src/geometry/framedPath.ts:59 (needsFrame)                    |     1 |     4 | medium   |
| D27 | Baking a group transform approximates a held radial gradient even when the path keeps its frame                     | packages/svg/src/geometry/paintThroughMatrix.ts:136 (heldIn)               |     2 |     1 | medium   |
| D28 | Uneven group scaling redraws unframed rounded corners with the wrong shape                                          | packages/svg/src/geometry/framedPath.ts:74 (contentThrough)                |     2 |     2 | medium   |
| D29 | Matching infinities fail the painted-box comparison                                                                 | packages/svg/src/geometry/writtenAlike.ts:14 (close)                       |     2 |     3 | low      |
| D30 | Baking a positive group scale leaves a box-anchored pattern's tiles unscaled                                        | packages/svg/src/geometry/paintThroughMatrix.ts:72 (needsBox)              |     2 |     2 | medium   |
| D31 | A singular SVG transform leaves text and images visible at full size                                                | packages/svg/src/geometry/placeBox.ts:103 (placeNode)                      |     2 |     1 | medium   |
| D32 | A wide group can silently pull a vertically shifted clip back to its box                                            | packages/svg/src/geometry/framedPath.ts:131 (outlineIn)                    |     2 |     3 | low      |
| D33 | Wrapping a framed path in a frame group severs inherited paint animation                                            | packages/svg/src/geometry/framedWrite.ts:22 (inFrameGroup)                 |     3 |     2 | medium   |
| D34 | Baking and directly writing a group disagree on where a gradient with unstated units lands                          | packages/svg/src/geometry/paintThroughMatrix.ts:34 (fillThroughMatrix)     |     3 |     1 | medium   |
| D35 | Nested group scales are lost on inherited solid strokes when transforms are baked                                   | packages/svg/src/geometry/bakeTransforms.ts:23 (bake)                      |     4 |     2 | medium   |
| D36 | Transform baking leaves the alternate animation path in its old coordinates                                         | packages/svg/src/geometry/bakeTransforms.ts:68 (bakePath)                  |     4 |     1 | medium   |
| D37 | Fit-to-viewport scaling treats implicit and explicit bend tolerances differently                                    | packages/svg/src/geometry/metricScale.ts:108 (scalePathEffect)             |     4 |     1 | low      |
| D38 | SVG number lists accept malformed decimals without a separator                                                      | packages/svg/src/geometry/transform.ts:36 (readNumbers)                    |     5 |     1 | low      |
| D39 | A world-sized marker loses its stretch on a non-scaling stroke when a transform is baked                            | packages/svg/src/geometry/framedPath.ts:59 (needsFrame)                    |     5 |     1 | medium   |
