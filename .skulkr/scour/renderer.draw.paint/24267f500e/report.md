# renderer.draw.paint: saturation

Repeated blind reviews of the area `renderer.draw.paint` (10 files, 1260 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: the next defect would cost about $0.34, over the limit of $0.29 (4× the $0.07 going rate). The next defect should cost about $0.34. `skulkr scour report renderer.draw.paint` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.48 |    $0.10 |     2.2 |
|   3 | codex  |        7 |   2 |        8 |   3 |   5 |        8.6 |    0.6 |     8.7% | $0.47 |    $0.14 |     2.3 |
|   4 | codex  |        5 |   0 |        8 |   2 |   2 |        8.8 |    0.8 |     6.7% | $0.34 |    $0.18 |     1.4 |
|   5 | codex  |        5 |   1 |        9 |   3 |   1 |       10.2 |    1.2 |    10.7% | $0.48 |    $0.21 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       10 |       12.5 |    2.5 |    14.5% |       – |
| claude      | Chao2     |         4 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        10 |       11 |        5.0 |    4.5 |    18.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                               | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | Renderer disposal never deletes the cached quad VAOs (no deleteGeometry call), leaking them on a context that outlives the renderer                      | packages/renderer/src/draw/quad.ts:23                               |     – |     0 | low      |
| D2  | A retained group nested in an effects buffer inside another retained group's tile reuses the scratch buffer that tile is still drawing into              | packages/renderer/src/draw/retained.ts:61 (drawRetainedGroup)       |     – |     0 | medium   |
| D3  | Renderer disposal deletes the quad's vertex and index buffers but never the cached quad geometry (vertex arrays), leaking them on a shared WebGL context | packages/renderer/src/draw/quad.ts:25                               |     1 |     1 | low      |
| D4  | An image source rect that extends out of bounds but covers the full image understates minification, so the wrong sampling level is chosen                | packages/renderer/src/draw/image.ts:46 (drawImage)                  |     2 |     2 | low      |
| D5  | A retained runtime bitmap pattern keeps showing pixels after its bitmap is closed                                                                        | packages/renderer/src/draw/patternBatch.ts:99 (stagePattern)        |     2 |     4 | medium   |
| D6  | A closed runtime bitmap can reach a pattern texture upload                                                                                               | packages/renderer/src/draw/patternBatch.ts:99 (stagePattern)        |     2 |     4 | medium   |
| D7  | Retained path fills can restart a registered paint's screen pattern at each tile                                                                         | packages/renderer/src/draw/retained.ts:62 (drawRetainedGroup)       |     2 |     4 | medium   |
| D8  | Atlas glyphs shift the phase of a registered paint that reads fragment coordinates                                                                       | packages/renderer/src/draw/scratchPass.ts:68 (renderPaintToScratch) |     2 |     4 | medium   |
| D9  | Pattern raster size uses the horizontal pixel ratio for both axes                                                                                        | packages/renderer/src/draw/patternBatch.ts:81 (noteTileDrawnAt)     |     3 |     3 | low      |
| D10 | Automatic mipmap detection misses minification under shear                                                                                               | packages/renderer/src/draw/image.ts:24 (minifiedLimits)             |     3 |     1 | low      |
| D11 | Registered image textures can stay stale inside retained groups after an image reload                                                                    | packages/renderer/src/draw/retained.ts:94 (drawRetainedGroup)       |     5 |     1 | medium   |
