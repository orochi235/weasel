# renderer.culling: saturation

Repeated blind reviews of the area `renderer.culling` (8 files, 945 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.36 (4× the $0.09 going rate). The next defect should cost about $0.40. `skulkr ledger report renderer.culling` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   8 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.34 |    $0.04 |     2.1 |
|   3 | codex  |       10 |   3 |       12 |   5 |   6 |       13.4 |    1.4 |    11.4% | $0.39 |    $0.06 |     2.2 |
|   4 | codex  |       10 |   1 |       13 |   3 |   3 |       14.1 |    1.1 |     5.8% | $0.34 |    $0.08 |     2.6 |
|   5 | codex  |       12 |   3 |       16 |   5 |   2 |       21.0 |    5.0 |     9.7% | $0.42 |    $0.09 |     2.4 |
|   6 | codex  |        9 |   1 |       17 |   4 |   4 |       18.7 |    1.7 |     5.5% | $0.50 |    $0.12 |     2.0 |
|   7 | codex  |       10 |   0 |       17 |   2 |   4 |       17.4 |    0.4 |     1.9% | $0.55 |    $0.15 |     2.2 |
|   8 | codex  |        8 |   2 |       19 |   4 |   4 |       20.8 |    1.8 |     4.5% | $0.57 |    $0.16 |     2.8 |
|   9 | codex  |        6 |   6 |       25 |  10 |   4 |       36.1 |   11.1 |    12.1% | $0.37 |    $0.14 |     1.6 |
|  10 | codex  |        4 |   0 |       25 |   6 |   8 |       27.0 |    2.0 |     5.9% | $0.48 |    $0.16 |     2.4 |
|  11 | codex  |        5 |   1 |       26 |   7 |   4 |       31.6 |    5.6 |     7.5% | $0.41 |    $0.17 |     1.8 |
|  12 | codex  |        4 |   0 |       26 |   6 |   5 |       29.3 |    3.3 |     5.9% | $0.36 |    $0.18 |     1.4 |
|  13 | codex  |        3 |   2 |       28 |   8 |   5 |       33.9 |    5.9 |     8.0% | $0.43 |    $0.18 |     1.8 |
|  14 | codex  |        3 |   1 |       29 |   8 |   6 |       34.0 |    5.0 |     7.6% | $0.47 |    $0.19 |     2.2 |
|  15 | codex  |        4 |   3 |       32 |  11 |   5 |       43.3 |   11.3 |    10.5% | $0.42 |    $0.19 |     1.9 |
|  16 | codex  |        3 |   0 |       32 |  10 |   6 |       39.8 |    7.8 |     9.2% | $0.43 |    $0.20 |     1.9 |
|  17 | codex  |        4 |   3 |       35 |  13 |   5 |       50.9 |   15.9 |    11.8% | $0.75 |    $0.21 |     3.8 |
|  18 | codex  |        5 |   4 |       39 |  16 |   6 |       59.1 |   20.1 |    13.9% | $0.80 |    $0.21 |     4.1 |
|  19 | codex  |        4 |   2 |       41 |  16 |   8 |       56.2 |   15.2 |    13.3% | $0.82 |    $0.22 |     4.2 |
|  20 | codex  |        5 |   2 |       43 |  16 |   9 |       56.5 |   13.5 |    12.7% | $0.64 |    $0.22 |     3.7 |
|  21 | codex  |        4 |   1 |       44 |  16 |   9 |       57.5 |   13.5 |    12.3% | $0.63 |    $0.23 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       17.9 |    4.9 |    24.7% |       – |
| all sources | Chao2     |        22 |       44 |       21.0 |   13.6 |    12.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                                                 | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Blurring a translucent box shadow can increase its peak opacity.                                                      | packages/renderer/src/dropShadow.ts:79                                                |     1 |     8 | medium   |
| D2  | A throwing paint cleanup interrupts renderer disposal                                                                 | packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)              |     2 |     4 | medium   |
| D3  | A throwing paint cleanup prevents context restoration                                                                 | packages/renderer/src/contextResources.ts:111 (ContextResources.restore)              |     2 |     4 | medium   |
| D4  | The culling oracle misses shapes that cover the view with every vertex outside                                        | packages/renderer/src/cullTree.fixture.ts:86 (painted)                                |     2 |     6 | medium   |
| D5  | The culling oracle accepts removal of empty destination-clearing groups                                               | packages/renderer/src/cullTree.fixture.ts:121 (paintsInside)                          |     2 |     6 | medium   |
| D6  | Nested effects overwrite the oracle's earlier clip stage                                                              | packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)                          |     2 |     8 | medium   |
| D7  | Culling can remove an isolated group's visible transparent-pixel tint                                                 | packages/renderer/src/cullDrawCommands.ts:67 (cullOne)                                |     2 |     5 | medium   |
| D8  | A fixed CSS-pixel cull pad misses ID pixels on low-resolution surfaces                                                | packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)                       |     2 |     7 | medium   |
| D9  | A trailing empty span is charged for another span's final draw                                                        | packages/renderer/src/drawStream.ts:23 (drawStream)                                   |     2 |     6 | low      |
| D10 | A small blurred shadow can lose its fully covered center                                                              | packages/renderer/src/dropShadow.ts:63 (dropShadowLayers)                             |     3 |     2 | low      |
| D11 | Clip-generated vertices can exceed the per-flush batch limit                                                          | packages/renderer/src/drawBatch.ts:125 (DrawBatch.pushQuad)                           |     3 |     3 | low      |
| D12 | Readiness ignores a pending id composite program                                                                      | packages/renderer/src/contextResources.ts:89 (ContextResources.programsReady)         |     3 |     2 | low      |
| D13 | A failed child draw leaves a stencil clip active on a shared target                                                   | packages/renderer/src/draw.ts:74 (drawGroup)                                          |     4 |     2 | medium   |
| D14 | Changing minification while WebGL is lost re-registers the lost renderer's image cache.                               | packages/renderer/src/contextResources.ts:136 (ContextResources.setImageMinification) |     5 |     3 | medium   |
| D15 | Culling can drop a command even when one axis of its bounds is unknown.                                               | packages/renderer/src/cullDrawCommands.ts:112 (boxMisses)                             |     5 |     3 | low      |
| D16 | A stale profiling span aborts drawing a shorter frame.                                                                | packages/renderer/src/drawStream.ts:21 (drawStream)                                   |     5 |     1 | low      |
| D17 | When allocating the quad index buffer fails, the vertex buffer and batch program already created are never released   | packages/renderer/src/contextResources.ts:99 (uploadQuadGeometry)                     |     6 |     1 | low      |
| D18 | Frames that only draw IDs never release per-frame resources, so offscreen targets pile up without limit               | packages/renderer/src/contextResources.ts:167 (startFrame)                            |     8 |     1 | medium   |
| D19 | Color frames that fail leave temporary GPU meshes unreleased, and they build up across frames                         | packages/renderer/src/contextResources.ts:167 (startFrame)                            |     8 |     1 | medium   |
| D20 | Rectangular ID reads can drop effects that reach the rectangle vertically                                             | packages/renderer/src/cullDrawCommands.ts:67 (cullOne)                                |     9 |     4 | medium   |
| D21 | A failed GPU rebuild can leave a restored renderer using dead handles                                                 | packages/renderer/src/contextResources.ts:162 (restore)                               |     9 |     4 | medium   |
| D22 | The must-stay oracle treats rotated clip boxes as painted area                                                        | packages/renderer/src/cullTree.fixture.ts:158 (paintsInside)                          |     9 |     3 | low      |
| D23 | Group culling bypasses the safeguard for fonts that are still loading                                                 | packages/renderer/src/cullDrawCommands.ts:67 (cullOne)                                |     9 |     2 | medium   |
| D24 | Degenerate image triangles can be declared visible by the test oracle                                                 | packages/renderer/src/cullTree.fixture.ts:124 (triangleMeetsBox)                      |     9 |     1 | low      |
| D25 | Empty paint bounds are treated as indeterminate                                                                       | packages/renderer/src/cullDrawCommands.ts:122 (boxMisses)                             |     9 |     4 | low      |
| D26 | Fading a blurred shadow changes the density of its interior                                                           | packages/renderer/src/dropShadow.ts:86 (dropShadowCommand)                            |    11 |     1 | low      |
| D27 | A failed context restore leaves newly allocated GPU resources live                                                    | packages/renderer/src/contextResources.ts:160 (restore)                               |    13 |     4 | medium   |
| D28 | A faint blurred shadow can round away on every layer, so it is not drawn at all                                       | packages/renderer/src/dropShadow.ts:84 (dropShadowCommand)                            |    13 |     1 | low      |
| D29 | Blur can recreate a shadow whose negative spread erased its source, so a shadow is drawn where none should be         | packages/renderer/src/dropShadow.ts:66 (dropShadowLayers)                             |    14 |     2 | low      |
| D30 | Batches crossing span boundaries are charged to the wrong span                                                        | packages/renderer/src/drawStream.ts:30 (drawStream)                                   |    15 |     1 | medium   |
| D31 | Positive spread rounds shadows differently for visually identical pill boxes                                          | packages/renderer/src/dropShadow.ts:53 (dropShadowLayers)                             |    15 |     1 | low      |
| D32 | Culling can use a replacement shader's bounds while the renderer still draws the old shader                           | packages/renderer/src/cullDrawCommands.ts:69 (cullOne)                                |    15 |     1 | medium   |
| D33 | The recursive culling oracle forgets enclosing clips when it checks nested commands                                   | packages/renderer/src/cullTree.fixture.ts:211 (checkCull)                             |    17 |     2 | low      |
| D34 | Pixel-sized markers can grow past the culling margin when the draw snaps their size, so visible markers can be culled | packages/renderer/src/cullDrawCommands.ts:85 (cullOne)                                |    17 |     2 | low      |
| D35 | Blurring a translucent shadow rounds its RGB before compositing, shifting its color                                   | packages/renderer/src/dropShadow.ts:93 (dropShadowCommand)                            |    17 |     1 | low      |
| D36 | Culling drops paths that a registered paint's vertex shader moves into view                                           | packages/renderer/src/cullDrawCommands.ts:84 (cullOne)                                |    18 |     2 | medium   |
| D37 | A paint release that disposes the renderer during context restoration can resurrect GPU resources                     | packages/renderer/src/contextResources.ts:174 (ContextResources.restore)              |    18 |     1 | low      |
| D38 | The culling oracle accepts in-place changes to its input                                                              | packages/renderer/src/cullTree.fixture.ts:196 (checkCull)                             |    18 |     1 | low      |
| D39 | Blurring a translucent shadow changes its peak alpha under an enclosing color matrix                                  | packages/renderer/src/dropShadow.ts:96 (dropShadowCommand)                            |    18 |     4 | medium   |
| D40 | A renderer that stays lost keeps previously drawn registered images alive                                             | packages/renderer/src/contextResources.ts:216 (contextLost)                           |    19 |     3 | medium   |
| D41 | An unavailable effect prevents a working blur from reading past the framebuffer edge                                  | packages/renderer/src/draw.ts:53 (drawGroup)                                          |    19 |     1 | medium   |
| D42 | Failed context restoration deletes handles from the dead context                                                      | packages/renderer/src/contextResources.ts:176 (restore)                               |    20 |     2 | low      |
| D43 | The cull oracle requires paint to survive outside a rotated clip                                                      | packages/renderer/src/cullTree.fixture.ts:165 (spreadTo)                              |    20 |     1 | low      |
| D44 | The culling oracle treats an effect's maximum reach as guaranteed paint                                               | packages/renderer/src/cullTree.fixture.ts:186 (paintsInside)                          |    21 |     1 | low      |
