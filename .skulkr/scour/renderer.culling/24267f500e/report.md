# renderer.culling: saturation

Repeated blind reviews of the area `renderer.culling` (7 files, 945 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 8 times, so it goes to a spot fix first. The next defect should cost about $0.83. `skulkr scour report renderer.culling` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       19 |       20.8 |    1.8 |     4.6% |       – |
| all sources | Chao2     |         9 |       19 |        8.0 |    1.8 |     4.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                                 | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Blurring a translucent box shadow can increase its peak opacity.                                                    | packages/renderer/src/dropShadow.ts:79                                                |     1 |     8 | medium   |
| D2  | A throwing paint cleanup interrupts renderer disposal                                                               | packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)              |     2 |     4 | medium   |
| D3  | A throwing paint cleanup prevents context restoration                                                               | packages/renderer/src/contextResources.ts:111 (ContextResources.restore)              |     2 |     4 | medium   |
| D4  | The culling oracle misses shapes that cover the view with every vertex outside                                      | packages/renderer/src/cullTree.fixture.ts:86 (painted)                                |     2 |     6 | medium   |
| D5  | The culling oracle accepts removal of empty destination-clearing groups                                             | packages/renderer/src/cullTree.fixture.ts:121 (paintsInside)                          |     2 |     6 | medium   |
| D6  | Nested effects overwrite the oracle's earlier clip stage                                                            | packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)                          |     2 |     5 | low      |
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
