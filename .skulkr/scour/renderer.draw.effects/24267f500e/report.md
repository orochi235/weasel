# renderer.draw.effects: saturation

Repeated blind reviews of the area `renderer.draw.effects` (13 files, 1359 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report renderer.draw.effects` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.24 |    $0.12 |     0.3 |
|   2 | codex  |        7 |   6 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.48 |    $0.09 |     1.8 |
|   3 | codex  |       10 |   5 |       13 |   8 |   4 |       18.3 |    5.3 |    28.1% | $0.60 |    $0.10 |     2.6 |
|   4 | codex  |       11 |   2 |       15 |   5 |   6 |       16.6 |    1.6 |     9.3% | $0.68 |    $0.13 |     2.7 |
|   5 | codex  |        9 |   1 |       16 |   6 |   2 |       23.2 |    7.2 |    13.2% | $0.58 |    $0.16 |     2.2 |
|   6 | codex  |        9 |   5 |       21 |  10 |   3 |       34.9 |   13.9 |    18.6% | $0.55 |    $0.15 |     3.7 |
|   7 | codex  |        4 |   4 |       25 |  14 |   3 |       53.0 |   28.0 |    25.1% | $0.43 |    $0.14 |     2.1 |
|   8 | codex  |        3 |   0 |       25 |  11 |   6 |       33.8 |    8.8 |    17.3% | $0.52 |    $0.16 |     2.2 |
|   9 | codex  |        4 |   1 |       26 |  12 |   4 |       42.0 |   16.0 |    18.8% | $0.52 |    $0.18 |     2.6 |
|  10 | codex  |        3 |   2 |       28 |  13 |   5 |       43.2 |   15.2 |    19.3% | $0.47 |    $0.18 |     2.5 |
|  11 | codex  |        4 |   2 |       30 |  15 |   4 |       55.6 |   25.6 |    21.6% | $0.52 |    $0.19 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        7 |       17.5 |   10.5 |    75.0% |       – |
| all sources | Chao2     |        16 |       31 |       11.0 |   21.1 |    20.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                                                                        | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Batch and direct linear-gradient math disagree for lengths below 0.0001, so short gradients change appearance between batched and direct draws                                      | packages/renderer/src/draw/gradient.ts:93                                                                                    |     1 |     5 | medium   |
| D2  | drawGroupWithEffects and drawInto leave the context redirected if a child throws                                                                                                    | packages/renderer/src/draw/groupEffects.ts:113 (drawGroupWithEffects); packages/renderer/src/draw/retained.ts:151 (drawInto) |     – |     0 | low      |
| D3  | ID readback culls against the unrounded CSS rect while reading back outward-rounded device pixels, so at DPR below 1 small objects are culled and picking returns the background ID | packages/renderer/src/draw/idRender.ts:58                                                                                    |     1 |     2 | medium   |
| D4  | An unresolved texture handle in setUniform leaves the previous command's texture bound, so the shader samples the wrong texture                                                     | packages/renderer/src/draw/customShader.ts:56 (setUniform)                                                                   |     2 |     4 | medium   |
| D5  | An effect window larger than the allowed size is silently clamped, cutting off visible content                                                                                      | packages/renderer/src/draw/groupEffects.ts:52 (effectsWindow)                                                                |     2 |     5 | medium   |
| D6  | A full-coverage composite inside an enclosing offscreen window can leave stale pixels in that window                                                                                | packages/renderer/src/draw/groupEffects.ts:44 (effectsWindow)                                                                |     2 |     2 | medium   |
| D7  | Picking returns the source group of a destination-out eraser instead of what is visible under it                                                                                    | packages/renderer/src/draw/groupEffects.ts:163 (drawGroupWithEffects)                                                        |     2 |     5 | medium   |
| D8  | When an effect draw throws, its GPU target is never released, so each picking retry leaks another target                                                                            | packages/renderer/src/draw/groupEffects.ts:107 (drawGroupWithEffects)                                                        |     2 |     1 | medium   |
| D9  | The alpha boost in an isolated group's ID composite can drop the pick ID of a child that should be pickable                                                                         | packages/renderer/src/draw/idComposite.ts:49 (ID_COMPOSITE_FRAG)                                                             |     2 |     2 | medium   |
| D10 | Custom shader quads ignore their enclosing group's opacity and color matrix                                                                                                         | packages/renderer/src/draw/customShader.ts:186 (drawShader)                                                                  |     3 |     1 | medium   |
| D11 | Isolating a group shifts its vertical placement when the backing store rounds the x and y axes differently                                                                          | packages/renderer/src/draw/groupEffects.ts:119 (drawGroupWithEffects)                                                        |     3 |     4 | medium   |
| D12 | A source-in group's blur doesn't pull in pixels from outside the drawing buffer, because the effects window is clipped to the buffer                                                | packages/renderer/src/draw/groupEffects.ts:45 (effectsWindow)                                                                |     3 |     3 | medium   |
| D13 | A color effect can make a child visible even though its pick id was discarded, so picking misses a visible child                                                                    | packages/renderer/src/draw/groupEffects.ts:125 (drawGroupWithEffects)                                                        |     3 |     5 | medium   |
| D14 | At fractional backing-store sizes, a point pick can read the pixel next to the one under the pointer                                                                                | packages/renderer/src/draw/idRender.ts:30 (idReadRect)                                                                       |     3 |     3 | medium   |
| D15 | ID-only rendering keeps a GPU target for every size it renders at and never frees the old ones                                                                                      | packages/renderer/src/draw/idRender.ts:64 (drawIdFrame)                                                                      |     4 |     1 | medium   |
| D16 | Isolating a group lets a child marked unpickable claim the group's pick ID                                                                                                          | packages/renderer/src/draw/idComposite.ts:54 (ID_COMPOSITE_FRAG)                                                             |     4 |     1 | medium   |
| D17 | A draw with an explicit pickId of 0 writes ID 0 over the pick ID already beneath it instead of leaving it                                                                           | packages/renderer/src/draw/idFrame.ts:24 (idDrawn)                                                                           |     5 |     1 | medium   |
| D18 | Whole-array uniform writes can pass WebGL the wrong typed-array class.                                                                                                              | packages/renderer/src/draw/customShader.ts:128 (setUniformArray)                                                             |     6 |     1 | low      |
| D19 | An isolated group's alpha bias can make its offscreen allocation padding visible.                                                                                                   | packages/renderer/src/draw/groupEffects.ts:48 (effectsWindow)                                                                |     6 |     1 | medium   |
| D20 | The paint-to-device matrix uses the horizontal backing scale for the vertical axis.                                                                                                 | packages/renderer/src/draw/gradient.ts:193 (spaceToDevice)                                                                   |     6 |     1 | low      |
| D21 | Folding group alpha into a solid can bypass the shader's paint-alpha clamp.                                                                                                         | packages/renderer/src/draw/foldColor.ts:55 (foldColorInto)                                                                   |     6 |     1 | low      |
| D22 | A missing effect changes how overlapping children fade under group opacity.                                                                                                         | packages/renderer/src/draw/groupEffects.ts:152 (drawGroupWithEffects)                                                        |     6 |     1 | low      |
| D23 | Nested isolated color matrices are composed for picking without the intermediate alpha clamping, so pick coverage can differ from what is drawn                                     | packages/renderer/src/draw/idFrame.ts:28 (composeMapping)                                                                    |     7 |     3 | medium   |
| D24 | A nested destination-out group can make erased pixels pickable                                                                                                                      | packages/renderer/src/draw/idComposite.ts:135 (ID_COMPOSITE_FRAG)                                                            |     7 |     3 | medium   |
| D25 | Rectangular ID reads can cull visible effect pixels on rounded buffers                                                                                                              | packages/renderer/src/draw/idRender.ts:67 (drawIdFrame)                                                                      |     7 |     3 | low      |
| D26 | A custom shader command that omits a uniform inherits the value an earlier draw set                                                                                                 | packages/renderer/src/draw/customShader.ts:198 (drawShader)                                                                  |     7 |     1 | medium   |
| D27 | Nested isolated opacity is applied on the wrong side of an outer alpha matrix when mappings are composed for picking, so pick coverage differs from what is drawn                   | packages/renderer/src/draw/idFrame.ts:28 (composeMapping)                                                                    |     9 |     2 | medium   |
| D28 | Source-in tests the accumulated group's alpha against the last child's ID, so the pick result can be wrong for a source-in group                                                    | packages/renderer/src/draw/idComposite.ts:134 (ID_COMPOSITE_FRAG)                                                            |    10 |     1 | medium   |
| D29 | A group's transform shifts the documented world coordinates that custom shaders receive                                                                                             | packages/renderer/src/draw/customShader.ts:234 (drawShader)                                                                  |    10 |     1 | medium   |
| D30 | A scalar write followed by a whole-array write leaves array elements live when a later command omits the uniform, so it inherits stale values                                       | packages/renderer/src/draw/customShader.ts:203 (setUniforms)                                                                 |    11 |     1 | medium   |
| D31 | Pixel flattening can exceed its requested device-pixel tolerance on rounded buffers                                                                                                 | packages/renderer/src/draw/flattenTolerance.ts:32 (inCssPixels)                                                              |    11 |     1 | low      |
