# renderer.culling: saturation

Repeated blind reviews of the area `renderer.culling` (8 files, 945 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.29, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.29. `skulkr scour report renderer.culling` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   8 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.34 |    $0.04 |     2.1 |
|   3 | codex  |       10 |   3 |       11 |   5 |   5 |       12.7 |    1.7 |    13.9% | $0.39 |    $0.07 |     2.2 |
|   4 | codex  |       10 |   1 |       12 |   3 |   3 |       13.1 |    1.1 |     6.4% | $0.34 |    $0.09 |     2.6 |
|   5 | codex  |       12 |   3 |       15 |   5 |   2 |       20.0 |    5.0 |    10.7% | $0.42 |    $0.10 |     2.4 |
|   6 | codex  |        9 |   1 |       16 |   4 |   4 |       17.7 |    1.7 |     6.0% | $0.50 |    $0.12 |     2.0 |
|   7 | codex  |       10 |   0 |       16 |   2 |   4 |       16.4 |    0.4 |     2.1% | $0.55 |    $0.16 |     2.2 |
|   8 | codex  |        8 |   2 |       18 |   4 |   4 |       19.8 |    1.8 |     4.9% | $0.57 |    $0.17 |     2.8 |
|   9 | codex  |        6 |   6 |       24 |  10 |   4 |       35.1 |   11.1 |    13.0% | $0.37 |    $0.15 |     1.6 |
|  10 | codex  |        4 |   0 |       24 |   6 |   8 |       26.0 |    2.0 |     6.3% | $0.48 |    $0.17 |     2.4 |
|  11 | codex  |        5 |   1 |       25 |   7 |   4 |       30.6 |    5.6 |     8.0% | $0.41 |    $0.17 |     1.8 |
|  12 | codex  |        4 |   0 |       25 |   6 |   5 |       28.3 |    3.3 |     6.3% | $0.36 |    $0.19 |     1.4 |
|  13 | codex  |        3 |   2 |       27 |   8 |   5 |       32.9 |    5.9 |     8.5% | $0.43 |    $0.19 |     1.8 |
|  14 | codex  |        3 |   1 |       28 |   8 |   6 |       33.0 |    5.0 |     8.2% | $0.47 |    $0.20 |     2.2 |
|  15 | codex  |        4 |   3 |       31 |  11 |   5 |       42.3 |   11.3 |    11.4% | $0.42 |    $0.20 |     1.9 |
|  16 | codex  |        3 |   0 |       31 |  10 |   6 |       38.8 |    7.8 |    10.0% | $0.43 |    $0.21 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        6 |        8.3 |    2.3 |    34.3% |       – |
| all sources | Chao2     |        17 |       31 |       16.0 |    7.8 |    10.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                                 | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Blurring a translucent box shadow can increase its peak opacity.                                                    | packages/renderer/src/dropShadow.ts:79                                                |     1 |     8 | medium   |
| D2  | A throwing paint cleanup interrupts renderer disposal                                                               | packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)              |     2 |     4 | medium   |
| D3  | A throwing paint cleanup prevents context restoration                                                               | packages/renderer/src/contextResources.ts:111 (ContextResources.restore)              |     2 |     4 | medium   |
| D4  | The culling oracle misses shapes that cover the view with every vertex outside                                      | packages/renderer/src/cullTree.fixture.ts:86 (painted)                                |     2 |     6 | medium   |
| D5  | The culling oracle accepts removal of empty destination-clearing groups                                             | packages/renderer/src/cullTree.fixture.ts:121 (paintsInside)                          |     2 |     6 | medium   |
| D6  | Nested effects overwrite the oracle's earlier clip stage                                                            | packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)                          |     2 |     8 | medium   |
| D7  | Culling can remove an isolated group's visible transparent-pixel tint                                               | packages/renderer/src/cullDrawCommands.ts:67 (cullOne)                                |     2 |     5 | medium   |
| D8  | A fixed CSS-pixel cull pad misses ID pixels on low-resolution surfaces                                              | packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)                       |     2 |     7 | medium   |
| D9  | A trailing empty span is charged for another span's final draw                                                      | packages/renderer/src/drawStream.ts:23 (drawStream)                                   |     2 |     6 | low      |
| D10 | A small blurred shadow can lose its fully covered center                                                            | packages/renderer/src/dropShadow.ts:63 (dropShadowLayers)                             |     3 |     2 | low      |
| D11 | Clip-generated vertices can exceed the per-flush batch limit                                                        | packages/renderer/src/drawBatch.ts:125 (DrawBatch.pushQuad)                           |     3 |     2 | low      |
| D12 | Readiness ignores a pending id composite program                                                                    | packages/renderer/src/contextResources.ts:89 (ContextResources.programsReady)         |     3 |     2 | low      |
| D13 | A failed child draw leaves a stencil clip active on a shared target                                                 | packages/renderer/src/draw.ts:74 (drawGroup)                                          |     4 |     2 | medium   |
| D14 | Changing minification while WebGL is lost re-registers the lost renderer's image cache.                             | packages/renderer/src/contextResources.ts:136 (ContextResources.setImageMinification) |     5 |     3 | medium   |
| D15 | Culling can drop a command even when one axis of its bounds is unknown.                                             | packages/renderer/src/cullDrawCommands.ts:112 (boxMisses)                             |     5 |     3 | low      |
| D16 | A stale profiling span aborts drawing a shorter frame.                                                              | packages/renderer/src/drawStream.ts:21 (drawStream)                                   |     5 |     1 | low      |
| D17 | When allocating the quad index buffer fails, the vertex buffer and batch program already created are never released | packages/renderer/src/contextResources.ts:99 (uploadQuadGeometry)                     |     6 |     1 | low      |
| D18 | Frames that only draw IDs never release per-frame resources, so offscreen targets pile up without limit             | packages/renderer/src/contextResources.ts:167 (startFrame)                            |     8 |     1 | medium   |
| D19 | Color frames that fail leave temporary GPU meshes unreleased, and they build up across frames                       | packages/renderer/src/contextResources.ts:167 (startFrame)                            |     8 |     1 | medium   |
| D20 | Rectangular ID reads can drop effects that reach the rectangle vertically                                           | packages/renderer/src/cullDrawCommands.ts:67 (cullOne)                                |     9 |     4 | medium   |
| D21 | A failed GPU rebuild can leave a restored renderer using dead handles                                               | packages/renderer/src/contextResources.ts:162 (restore)                               |     9 |     4 | medium   |
| D22 | The must-stay oracle treats rotated clip boxes as painted area                                                      | packages/renderer/src/cullTree.fixture.ts:158 (paintsInside)                          |     9 |     3 | low      |
| D23 | Group culling bypasses the safeguard for fonts that are still loading                                               | packages/renderer/src/cullDrawCommands.ts:67 (cullOne)                                |     9 |     2 | medium   |
| D24 | Degenerate image triangles can be declared visible by the test oracle                                               | packages/renderer/src/cullTree.fixture.ts:124 (triangleMeetsBox)                      |     9 |     1 | low      |
| D25 | Empty paint bounds are treated as indeterminate                                                                     | packages/renderer/src/cullDrawCommands.ts:122 (boxMisses)                             |     9 |     4 | low      |
| D26 | Fading a blurred shadow changes the density of its interior                                                         | packages/renderer/src/dropShadow.ts:86 (dropShadowCommand)                            |    11 |     1 | low      |
| D27 | A failed context restore leaves newly allocated GPU resources live                                                  | packages/renderer/src/contextResources.ts:160 (restore)                               |    13 |     4 | medium   |
| D28 | A faint blurred shadow can round away on every layer, so it is not drawn at all                                     | packages/renderer/src/dropShadow.ts:84 (dropShadowCommand)                            |    13 |     1 | low      |
| D29 | Blur can recreate a shadow whose negative spread erased its source, so a shadow is drawn where none should be       | packages/renderer/src/dropShadow.ts:66 (dropShadowLayers)                             |    14 |     2 | low      |
| D30 | Batches crossing span boundaries are charged to the wrong span                                                      | packages/renderer/src/drawStream.ts:30 (drawStream)                                   |    15 |     1 | medium   |
| D31 | Positive spread rounds shadows differently for visually identical pill boxes                                        | packages/renderer/src/dropShadow.ts:53 (dropShadowLayers)                             |    15 |     1 | low      |
| D32 | Culling can use a replacement shader's bounds while the renderer still draws the old shader                         | packages/renderer/src/cullDrawCommands.ts:69 (cullOne)                                |    15 |     1 | medium   |
